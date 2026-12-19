import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { StorageService, getLocalDateString } from './storageService';
import { UserProfile } from '../types';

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

const makeUser = (overrides: Partial<UserProfile> = {}): UserProfile => {
  const today = getLocalDateString();
  return {
    id: 'uid_stage4c_test',
    name: 'Tester Stage4C',
    username: 'tester4c',
    usernameNormalized: 'tester4c',
    email: 'tester4c@startsehat.app',
    createdAt: '2026-10-01T00:00:00.000Z',
    isGuest: false,
    membershipTier: 'premium',
    subscriptionStatus: 'premium_active',
    premiumAccessEnabled: true,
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
    ...overrides,
  };
};

describe('Stage 4C — Progress Overview Bottom Nav & Full-Screen Workout Player', () => {
  beforeEach(() => {
    memoryStore = {};
  });

  it('persists and restores in-progress workout draft state across pauses and clears on completion', () => {
    const user = makeUser();
    StorageService.saveCurrentUser(user);

    StorageService.saveActiveWorkoutSession(
      {
        programId: 'beginner_foundation',
        dayNumber: 1,
        startedAt: '2026-12-17T08:00:00.000Z',
        sessionInstanceId: 'sess_4c_1',
        draftProgress: {
          activeTab: 'workout',
          activeExerciseIndex: 2,
          completedExercises: { bf_pushups: true, bf_rows: true },
          customLoadStrs: { bf_rows: '22.5' },
          customRepsStrs: { bf_rows: '12' },
          touchedPerformances: { bf_rows: true },
          exercisePerformances: {
            bf_rows: {
              weightKg: 22.5,
              repsCompleted: 12,
              formQuality: 'good',
              rirObserved: 1,
            },
          },
        },
      },
      user.id
    );

    const restored = StorageService.getActiveWorkoutSession(user.id);
    assert.ok(restored, 'Active workout session should be restored for user');
    assert.equal(restored?.programId, 'beginner_foundation');
    assert.equal(restored?.dayNumber, 1);
    assert.equal(restored?.draftProgress?.activeExerciseIndex, 2);
    assert.equal(restored?.draftProgress?.completedExercises?.bf_pushups, true);
    assert.equal(restored?.draftProgress?.customLoadStrs?.bf_rows, '22.5');
    assert.equal(restored?.draftProgress?.exercisePerformances?.bf_rows?.rirObserved, 1);

    // Completing the workout day clears the active session draft cleanly
    const updatedUser = StorageService.completeWorkoutDay(
      'beginner_foundation',
      1,
      ['bf_pushups', 'bf_rows'],
      28,
      undefined,
      undefined,
      true,
      'sess_4c_1'
    );
    assert.ok(updatedUser, 'completeWorkoutDay should return updated user');
    assert.equal(
      StorageService.getActiveWorkoutSession(user.id),
      null,
      'Active session draft should be cleared once workout session finishes'
    );
  });

  it('places Progress Overview with TrendingUp icon adjacent to center camera button in BottomNavBar', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/BottomNavBar.tsx'),
      'utf8'
    );
    assert.ok(src.includes("import { Camera, ClipboardList, Crown, Dumbbell, TrendingUp, User } from 'lucide-react';"));
    assert.ok(src.includes("const progressOverviewLabel = 'Progress Overview';"));
    assert.ok(src.includes('data-testid="bottom-nav-progress-overview"'));
    assert.ok(src.includes('<TrendingUp'));

    // Verify order: Left Wing -> Center Camera -> Right Wing starts with Progress Overview
    const cameraIdx = src.indexOf('data-testid="bottom-nav-camera-scan"');
    const progressIdx = src.indexOf('data-testid="bottom-nav-progress-overview"');
    const capIdx = src.indexOf('data-testid="bottom-nav-capabilities"');
    assert.ok(cameraIdx !== -1 && progressIdx !== -1 && capIdx !== -1);
    assert.ok(
      progressIdx > cameraIdx && progressIdx < capIdx,
      'Progress Overview must sit immediately after center Camera button and before Capabilities'
    );
  });

  it('wires ProgressOverviewView with Win Rate, Discipline Streak, and Today Nutrition without duplicating engines', () => {
    const viewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ProgressOverviewView.tsx'),
      'utf8'
    );
    assert.ok(viewSrc.includes('data-testid="progress-overview-winrate"'));
    assert.ok(viewSrc.includes('data-testid="progress-overview-streak"'));
    assert.ok(viewSrc.includes('data-testid="progress-overview-nutrition"'));
    assert.ok(viewSrc.includes('<WinRateCircularRing'));
    assert.ok(viewSrc.includes('<NutritionProgressCircle'));
    assert.ok(viewSrc.includes('user.completedWorkouts'));

    const dashSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Dashboard.tsx'),
      'utf8'
    );
    assert.ok(dashSrc.includes('<ProgressOverviewView'));
    assert.ok(dashSrc.includes('{!isPlayerOpen && ('));
    assert.ok(dashSrc.includes('userId={user.id}'));
  });

  it('renders WorkoutPlayerModal as a full-screen 100dvh view with a single unified scroll container and sticky footer', () => {
    const playerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkoutPlayerModal.tsx'),
      'utf8'
    );
    assert.ok(playerSrc.includes('data-testid="workout-player-fullscreen"'));
    assert.ok(playerSrc.includes('data-testid="workout-player-scroll-container"'));
    assert.ok(playerSrc.includes('data-testid="workout-player-footer"'));
    assert.ok(playerSrc.includes('fixed inset-0 z-50 w-full h-[100dvh]'));
    assert.ok(playerSrc.includes('<ExerciseIllustration'));
    assert.ok(playerSrc.includes('handleSaveAndContinueLater'));
    assert.ok(playerSrc.includes('draftProgress'));
    assert.ok(
      !playerSrc.includes('max-w-2xl bg-white'),
      'WorkoutPlayerModal must not render inside a centered max-w-2xl floating dialog card'
    );

    const scrollMatches = playerSrc.match(/overflow-y-auto/g) || [];
    assert.equal(
      scrollMatches.length,
      1,
      'WorkoutPlayerModal must contain exactly one overflow-y-auto scroll container'
    );

    const scrollIdx = playerSrc.indexOf('data-testid="workout-player-scroll-container"');
    const headerIdx = playerSrc.indexOf('<header');
    const mainIdx = playerSrc.indexOf('<main');
    const footerIdx = playerSrc.indexOf('data-testid="workout-player-footer"');
    assert.ok(
      scrollIdx !== -1 && headerIdx > scrollIdx && mainIdx > headerIdx && footerIdx > mainIdx,
      'Header and main content must be nested inside workout-player-scroll-container above the sticky footer'
    );
    assert.ok(
      !playerSrc.includes('lg:sticky'),
      'Exercise list aside must not use lg:sticky independent split positioning'
    );
  });
});
