import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildWinRateCalendarMonth } from './winRateCalendar';
import { calculateWinRateSummary } from './winRateEngine';
import { StorageService, getScheduledProgramDayForDate } from './storageService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile, WorkoutProgram } from '../types';

let memoryStore: Record<string, string> = {};

(globalThis as any).localStorage = {
  getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
  setItem: (key: string, value: string) => {
    memoryStore[key] = value;
  },
  removeItem: (key: string) => {
    delete memoryStore[key];
  },
  clear: () => {
    memoryStore = {};
  },
};

const program: WorkoutProgram =
  WORKOUT_PROGRAMS.find((p) => p.id === 'beginner_foundation') || WORKOUT_PROGRAMS[0];

const getNonRestExercises = (dayNumber: number): string[] => {
  const day = program.schedule.find((d) => d.dayNumber === dayNumber);
  if (!day || day.isRestDay) return [];
  return day.exercises.map((e) => e.id);
};

const findDayOfType = (
  user: UserProfile,
  dateKeys: string[],
  wantRest: boolean
): { dateKey: string; dayNumber: number } => {
  for (const dateKey of dateKeys) {
    const info = getScheduledProgramDayForDate(program, user, dateKey);
    if (info && Boolean(info.isRestDay) === wantRest) {
      return { dateKey, dayNumber: info.scheduledDay.dayNumber };
    }
  }
  throw new Error(`Could not find scheduled day with isRestDay=${wantRest} in ${dateKeys.join(', ')}`);
};

const makeBaseUser = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: 'uid_prog_cal_test',
  name: 'Progress Calendar Tester',
  username: 'progcal',
  usernameNormalized: 'progcal',
  email: 'progcal@startsehat.app',
  createdAt: '2026-10-01T00:00:00.000Z',
  isGuest: false,
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  premiumAccessEnabled: true,
  premiumExpiresAt: '2027-06-01T00:00:00.000Z',
  activeProgramId: program.id,
  hasCompletedAssessment: true,
  programStartDate: '2026-12-01',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-12-18',
  hydrationLogs: {},
  mealLogs: {},
  streakDays: 0,
  lastActiveDate: '2026-12-18',
  onboardingAccessState: 'program_ready',
  ...overrides,
});

describe('Progress Overview Redesign & Premium Win Rate Calendar', () => {
  beforeEach(() => {
    memoryStore = {};
  });

  it('locks Win Rate calendar data layer for Free users even when workout history exists', () => {
    const todayKey = '2026-12-18';
    const trainingDay = findDayOfType(
      makeBaseUser({ membershipTier: 'free', subscriptionStatus: 'free_selected', premiumAccessEnabled: false, premiumExpiresAt: undefined }),
      ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'],
      false
    );
    const fullExercises = getNonRestExercises(trainingDay.dayNumber);

    const freeUser = makeBaseUser({
      membershipTier: 'free',
      subscriptionStatus: 'free_selected',
      premiumAccessEnabled: false,
      premiumExpiresAt: undefined,
      completedWorkouts: {
        [`${trainingDay.dateKey}_day_${trainingDay.dayNumber}`]: {
          programId: program.id,
          dayNumber: trainingDay.dayNumber,
          completedDate: trainingDay.dateKey,
          completedAt: `${trainingDay.dateKey}T10:00:00.000Z`,
          durationMinutes: 42,
          completedExercises: fullExercises,
        },
      },
    });

    const result = buildWinRateCalendarMonth({
      user: freeUser,
      activeProgram: program,
      year: 2026,
      monthIndex: 11,
      todayDateKey: todayKey,
      language: 'id',
      nowMs: Date.parse('2026-12-18T12:00:00.000Z'),
    });

    assert.equal(result.isLocked, true);
    assert.deepEqual(result.days, []);
    assert.equal(result.programStartDate, null);
    assert.equal(result.overallAllTimeScore, null);
    assert.equal(result.summary.completedCount, 0);
    assert.equal(result.summary.missedCount, 0);
  });

  it('classifies completed, partial, missed, rest_day, scheduled, and no_schedule accurately for Premium users', () => {
    const todayKey = '2026-12-18';
    const baseUser = makeBaseUser({ programStartDate: '2026-12-05' });

    const candidatePastDates = [
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
    ];

    const trainingDates = candidatePastDates.filter((d) => {
      const info = getScheduledProgramDayForDate(program, baseUser, d);
      return info && !info.isRestDay;
    });
    assert.ok(trainingDates.length >= 3, 'Need at least 3 past training days');

    const completedDate = trainingDates[0];
    const partialDate = trainingDates[1];
    const missedDate = trainingDates[2];
    const restDayInfo = findDayOfType(baseUser, candidatePastDates, true);
    const futureTraining = findDayOfType(
      baseUser,
      ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'],
      false
    );

    const completedInfo = getScheduledProgramDayForDate(program, baseUser, completedDate)!;
    const partialInfo = getScheduledProgramDayForDate(program, baseUser, partialDate)!;
    const completedAllEx = getNonRestExercises(completedInfo.scheduledDay.dayNumber);
    const partialEx = getNonRestExercises(partialInfo.scheduledDay.dayNumber).slice(0, 1);

    const premiumUser = makeBaseUser({
      programStartDate: '2026-12-05',
      completedWorkouts: {
        [`${completedDate}_day_${completedInfo.scheduledDay.dayNumber}`]: {
          programId: program.id,
          dayNumber: completedInfo.scheduledDay.dayNumber,
          completedDate,
          completedAt: `${completedDate}T09:00:00.000Z`,
          durationMinutes: 40,
          completedExercises: completedAllEx,
        },
        [`${partialDate}_day_${partialInfo.scheduledDay.dayNumber}`]: {
          programId: program.id,
          dayNumber: partialInfo.scheduledDay.dayNumber,
          completedDate: partialDate,
          completedAt: `${partialDate}T09:00:00.000Z`,
          durationMinutes: 15,
          completedExercises: partialEx,
        },
      },
      hydrationLogs: {
        [completedDate]: 2500,
      },
    });

    // Save an unconfirmed draft workout session on missedDate to prove drafts never count as completed
    StorageService.saveCurrentUser(premiumUser);
    StorageService.saveActiveWorkoutSession(
      {
        programId: program.id,
        dayNumber: getScheduledProgramDayForDate(program, premiumUser, missedDate)!.scheduledDay.dayNumber,
        startedAt: `${missedDate}T18:00:00.000Z`,
        sessionInstanceId: 'draft_unconfirmed_1',
        draftProgress: {
          activeTab: 'workout',
          activeExerciseIndex: 0,
          completedExercises: { fake_ex: true },
          customLoadStrs: {},
          customRepsStrs: {},
          touchedPerformances: {},
          exercisePerformances: {},
        },
      },
      premiumUser.id
    );

    const month = buildWinRateCalendarMonth({
      user: premiumUser,
      activeProgram: program,
      year: 2026,
      monthIndex: 11,
      todayDateKey: todayKey,
      language: 'id',
      nowMs: Date.parse('2026-12-18T12:00:00.000Z'),
    });

    const authoritative = calculateWinRateSummary(
      premiumUser,
      program,
      'all',
      'id',
      todayKey
    );

    assert.equal(month.isLocked, false);
    assert.equal(month.days.length, 31);
    assert.equal(month.overallAllTimeScore, authoritative.overallScore);

    const byDate = new Map(month.days.map((d) => [d.dateKey, d]));

    assert.equal(byDate.get('2026-12-03')?.status, 'no_schedule');
    assert.equal(byDate.get(completedDate)?.status, 'completed');
    assert.equal(byDate.get(completedDate)?.hasHydrationLog, true);
    assert.equal(byDate.get(partialDate)?.status, 'partial');
    assert.equal(byDate.get(missedDate)?.status, 'missed');
    assert.equal(byDate.get(restDayInfo.dateKey)?.status, 'rest_day');
    assert.equal(byDate.get(restDayInfo.dateKey)?.isRestDay, true);
    assert.equal(byDate.get(futureTraining.dateKey)?.status, 'scheduled');

    // Verify dailyBreakdown matches authoritative engine score exactly
    const authCompletedBreakdown = authoritative.dailyBreakdowns.find(
      (b) => b.date === completedDate
    );
    assert.deepEqual(byDate.get(completedDate)?.dailyBreakdown, authCompletedBreakdown);
    assert.ok(month.summary.completedCount >= 1);
    assert.ok(month.summary.partialCount >= 1);
    assert.ok(month.summary.missedCount >= 1);
    assert.ok(month.summary.restDaysCount >= 1);
  });

  it('handles leap year February and year boundaries cleanly', () => {
    const user = makeBaseUser({ programStartDate: '2024-02-01' });
    const febLeap = buildWinRateCalendarMonth({
      user,
      activeProgram: program,
      year: 2024,
      monthIndex: 1,
      todayDateKey: '2024-02-15',
      language: 'en',
      nowMs: Date.parse('2024-02-15T12:00:00.000Z'),
    });
    assert.equal(febLeap.days.length, 29);
    assert.equal(febLeap.days[28].dateKey, '2024-02-29');

    const janNext = buildWinRateCalendarMonth({
      user,
      activeProgram: program,
      year: 2027,
      monthIndex: 0,
      todayDateKey: '2026-12-18',
      language: 'en',
      nowMs: Date.parse('2026-12-18T12:00:00.000Z'),
    });
    assert.equal(janNext.days.length, 31);
    assert.equal(janNext.days[0].dateKey, '2027-01-01');
  });

  it('removes Progress Overview from Today and orders sections Streak -> Nutrition -> Win Rate', () => {
    const dashboardSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Dashboard.tsx'),
      'utf8'
    );
    assert.ok(
      !dashboardSrc.includes('data-testid="progress-overview-section"'),
      'Dashboard Today page must not render progress-overview-section'
    );
    assert.ok(
      !dashboardSrc.includes('data-testid="dashboard-winrate-overview-btn"'),
      'Dashboard Today page must not render duplicate Win Rate overview button'
    );

    const viewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProgressOverviewView.tsx'),
      'utf8'
    );
    const streakIdx = viewSrc.indexOf('data-testid="progress-overview-streak"');
    const nutritionIdx = viewSrc.indexOf('data-testid="progress-overview-nutrition"');
    const winrateIdx = viewSrc.indexOf('data-testid="progress-overview-winrate"');
    assert.ok(streakIdx !== -1 && nutritionIdx !== -1 && winrateIdx !== -1);
    assert.ok(
      streakIdx < nutritionIdx && nutritionIdx < winrateIdx,
      'ProgressOverviewView must order sections: Discipline Streak -> Today Nutrition -> Win Rate'
    );
    assert.ok(
      viewSrc.includes('{isPremiumActive && isWinRateCalendarOpen && ('),
      'WinRateCalendarModal must only mount when user is Premium and calendar is open'
    );

    // Ensure BottomNavBar and WorkoutPlayerModal remain untouched in their key contracts
    const bottomNavSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/BottomNavBar.tsx'),
      'utf8'
    );
    assert.ok(bottomNavSrc.includes('data-testid="bottom-nav-camera-scan"'));
    assert.ok(bottomNavSrc.includes('data-testid="bottom-nav-progress-overview"'));

    const playerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkoutPlayerModal.tsx'),
      'utf8'
    );
    assert.ok(playerSrc.includes('data-testid="workout-player-scroll-container"'));
  });
});
