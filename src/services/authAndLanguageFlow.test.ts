import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService } from './storageService';
import { UserProfile, UserAssessment } from '../types';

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

test('Language Feature & Default English Preference', async (t) => {
  localStorage.clear();

  await t.test('1. Defaults to English (en) when no preference is saved', () => {
    const defaultLang = StorageService.getLanguagePreference();
    assert.equal(defaultLang, 'en');
  });

  await t.test('2. Saves and retrieves Indonesian (id) preference correctly', () => {
    StorageService.setLanguagePreference('id');
    const lang = StorageService.getLanguagePreference();
    assert.equal(lang, 'id');
  });

  await t.test('3. Switches back to English and persists across calls', () => {
    StorageService.setLanguagePreference('en');
    const lang = StorageService.getLanguagePreference();
    assert.equal(lang, 'en');
  });
});

test('Sidebar Guest User State & Seamless Account Migration', async (t) => {
  localStorage.clear();

  const dummyAssessment: UserAssessment = {
    goal: 'muscle_building',
    level: 'beginner',
    equipment: 'home_dumbbells',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    specificEquipment: ['pull_up_bar', 'dumbbells'],
    isCompleted: true,
    completedAt: '2026-10-22T08:00:00.000Z',
    version: 1,
  };

  const guestUser: UserProfile = {
    id: 'usr_guest_123',
    name: 'Guest Member',
    email: 'tamu@startset.app',
    createdAt: '2026-10-22T08:00:00.000Z',
    isGuest: true,
    assessment: dummyAssessment,
    hasCompletedAssessment: true,
    activeProgramId: 'beginner_foundation',
    onboardingAccessState: 'program_ready',
    completedWorkouts: {
      'beginner_foundation_day_1': {
        programId: 'beginner_foundation',
        dayNumber: 1,
        completedAt: '2026-10-22T08:30:00.000Z',
        completedDate: '2026-10-22',
        durationMinutes: 35,
        warmupCompleted: true,
        completedExercises: ['push_up_standard', 'bodyweight_squat'],
      },
    },
    streakDays: 1,
    waterIntakeTodayMl: 500,
    lastWaterDate: '2026-10-22',
    lastActiveDate: '2026-10-22',
  };

  await t.test('1. Correctly identifies guest user vs authenticated user', () => {
    assert.equal(StorageService.isGuestUser(guestUser), true);

    const normalUser: UserProfile = {
      id: 'reg_user_456',
      name: 'Budi Santoso',
      email: 'budi@example.com',
      createdAt: '2026-10-22T09:00:00.000Z',
      isGuest: false,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-10-22',
      streakDays: 0,
      lastActiveDate: '2026-10-22',
    };

    // Store in allUsers mock registry
    StorageService.saveCurrentUser(normalUser);
    assert.equal(StorageService.isGuestUser(normalUser), false);
  });

  await t.test('2. Migrates guest progress (assessment, workouts, streak) seamlessly into registered account', () => {
    const targetAccount: UserProfile = {
      id: 'usr_real_789',
      name: 'Budi Santoso',
      email: 'budi@example.com',
      createdAt: '2026-10-22T09:15:00.000Z',
      isGuest: false,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: '2026-10-22',
      streakDays: 0,
      lastActiveDate: '2026-10-22',
    };

    const merged = StorageService.migrateGuestDataToUser(guestUser, targetAccount);

    // Target identity is preserved
    assert.equal(merged.id, 'usr_real_789');
    assert.equal(merged.email, 'budi@example.com');
    assert.equal(merged.isGuest, false);

    // Guest assessment transferred
    assert.equal(merged.hasCompletedAssessment, true);
    assert.equal(merged.assessment?.equipment, 'home_dumbbells');
    assert.equal(merged.activeProgramId, 'beginner_foundation');

    // Completed workouts preserved
    assert.ok(merged.completedWorkouts['beginner_foundation_day_1']);
    assert.equal(merged.completedWorkouts['beginner_foundation_day_1'].dayNumber, 1);
    assert.equal(merged.completedWorkouts['beginner_foundation_day_1'].completedExercises.length, 2);

    // Streak preserved
    assert.equal(merged.streakDays, 1);
    assert.equal(merged.waterIntakeTodayMl, 500);
  });

  await t.test('3. Prevents duplicate workout entries during migration', () => {
    const existingWorkoutUser: UserProfile = {
      id: 'usr_existing_111',
      name: 'Sarah',
      email: 'sarah@example.com',
      createdAt: '2026-10-21T08:00:00.000Z',
      isGuest: false,
      completedWorkouts: {
        'beginner_foundation_day_1': {
          programId: 'beginner_foundation',
          dayNumber: 1,
          completedAt: '2026-10-21T08:30:00.000Z',
          completedDate: '2026-10-21',
          durationMinutes: 30,
          warmupCompleted: true,
          completedExercises: ['knee_push_up'],
        },
      },
      waterIntakeTodayMl: 250,
      lastWaterDate: '2026-10-22',
      streakDays: 1,
      lastActiveDate: '2026-10-22',
    };

    const merged = StorageService.migrateGuestDataToUser(guestUser, existingWorkoutUser);
    const workoutKeys = Object.keys(merged.completedWorkouts);
    // Keys must be unique; no duplicate entry created
    assert.equal(workoutKeys.filter(k => k === 'beginner_foundation_day_1').length, 1);
  });
});
