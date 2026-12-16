/**
 * Test Suite: Pemisahan Generator Latihan Bodyweight vs Full Gym Access — STARTSET
 *
 * Verifies strict equipment categorization:
 * 1. Bodyweight-Only (without pull-up bar):
 *    - 0 dumbbells, 0 barbells, 0 machines, 0 cables, 0 pull-ups.
 *    - Strict bodyweight movements only (push-ups, air squats, lunges, planks, inverted rows).
 * 2. Bodyweight-Only (with pull-up bar confirmed):
 *    - Allows bodyweight pull-ups (strict, tempo, L-sit).
 *    - 0 weighted pull-ups, 0 dumbbells, 0 machines, 0 cables.
 * 3. Full Gym Access:
 *    - Uses machine and cable catalog (Lat Pulldown, Seated Cable Row, Machine Chest Press, Leg Press, Leg Curl).
 *    - Exercises have resolved working loads (pin/plate weights).
 * 4. User Capability Synchronization:
 *    - Verified gym machine records in capabilities registry match working weights in adapted programs.
 * 5. Dynamic Equipment Switching:
 *    - Switching between Full Gym and Bodyweight Only immediately adapts the workout program without destroying workout history or streaks.
 */

import {
  getUserEquippedTools,
  isExerciseEquipmentSatisfied,
  adaptProgramToUser,
  determineExerciseLoad,
} from './programEngine';
import { StorageService } from './storageService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile, UserAssessment } from '../types';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    testsPassed++;
    console.log(`  ✓ ${message}`);
  } else {
    testsFailed++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

// Mock localStorage for headless Node/tsx execution
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

(global as any).localStorage = localStorageMock;

console.log('=== TEST SUITE: Pemisahan Generator Bodyweight vs Full Gym Access ===\n');

// -------------------------------------------------------------
// TEST 1: Strict Bodyweight Only Tool Extraction
// -------------------------------------------------------------
console.log('Test 1: Strict Bodyweight Tool Set Extraction');
{
  const bwAssessmentNoBar: UserAssessment = {
    goal: 'general_wellness',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasPullUpBarAccess: false,
    hasDumbbells: false,
    hasBench: false,
  };

  const toolsNoBar = getUserEquippedTools(bwAssessmentNoBar);
  assert(toolsNoBar.includes('bodyweight'), 'Bodyweight assessment includes bodyweight');
  assert(!toolsNoBar.includes('dumbbells'), 'Bodyweight assessment strictly excludes dumbbells');
  assert(!toolsNoBar.includes('barbell'), 'Bodyweight assessment strictly excludes barbell');
  assert(!toolsNoBar.includes('gym_machine'), 'Bodyweight assessment strictly excludes gym_machine');
  assert(!toolsNoBar.includes('cable_machine'), 'Bodyweight assessment strictly excludes cable_machine');
  assert(!toolsNoBar.includes('bench'), 'Bodyweight assessment strictly excludes bench');
  assert(!toolsNoBar.includes('pull_up_bar'), 'Bodyweight assessment without bar strictly excludes pull_up_bar');

  const bwAssessmentWithBar: UserAssessment = {
    ...bwAssessmentNoBar,
    hasPullUpBarAccess: true,
  };
  const toolsWithBar = getUserEquippedTools(bwAssessmentWithBar);
  assert(toolsWithBar.includes('pull_up_bar'), 'Bodyweight assessment with confirmed bar includes pull_up_bar');
  assert(!toolsWithBar.includes('dumbbells'), 'Bodyweight with bar still strictly excludes dumbbells');
}

// -------------------------------------------------------------
// TEST 2: Full Gym Access Tool Set Extraction
// -------------------------------------------------------------
console.log('\nTest 2: Full Gym Access Tool Set Extraction');
{
  const gymAssessment: UserAssessment = {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'full_gym',
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    hasPullUpBarAccess: true,
  };

  const gymTools = getUserEquippedTools(gymAssessment);
  assert(gymTools.includes('gym_machine'), 'Full gym includes gym_machine');
  assert(gymTools.includes('cable_machine'), 'Full gym includes cable_machine');
  assert(gymTools.includes('barbell'), 'Full gym includes barbell');
  assert(gymTools.includes('dumbbells'), 'Full gym includes dumbbells');
  assert(gymTools.includes('bench'), 'Full gym includes bench');
  assert(gymTools.includes('pull_up_bar'), 'Full gym includes pull_up_bar');
  assert(gymTools.includes('bodyweight'), 'Full gym includes bodyweight');
}

// -------------------------------------------------------------
// TEST 3: Exercise Equipment Compliance Validation
// -------------------------------------------------------------
console.log('\nTest 3: Exercise Equipment Satisfaction Validation');
{
  const bwToolsOnly = ['bodyweight', 'mat'] as any[];
  const gymToolsFull = [
    'bodyweight',
    'bench',
    'pull_up_bar',
    'mat',
    'barbell',
    'cable_machine',
    'gym_machine',
    'dumbbells',
  ] as any[];

  // Machine exercise
  const latPulldown = {
    id: 'lat-pulldown',
    name: 'Lat Pulldown Cable Machine',
    targetMuscle: 'Punggung',
    equipment: 'Cable Machine',
    requiredEquipment: ['cable_machine'] as any[],
    movementPattern: 'vertical_pull' as const,
    targetMuscleGroup: 'Punggung',
    difficultyLevel: 'intermediate' as const,
    sets: 4,
    reps: '8-12 reps',
    restSeconds: 60,
    coachingCue: '',
  };

  // Dumbbell exercise
  const dbBenchPress = {
    id: 'db-press',
    name: 'Flat Dumbbell Bench Press',
    targetMuscle: 'Dada',
    equipment: 'Dumbbells & Flat Bench',
    requiredEquipment: ['dumbbells', 'bench'] as any[],
    movementPattern: 'horizontal_push' as const,
    targetMuscleGroup: 'Dada',
    difficultyLevel: 'intermediate' as const,
    sets: 4,
    reps: '8-10 reps',
    restSeconds: 60,
    coachingCue: '',
  };

  // Pure bodyweight push-up
  const pushUp = {
    id: 'std-pushup',
    name: 'Standard Floor Push-Up Terkontrol',
    targetMuscle: 'Dada',
    equipment: 'Matras / Lantai',
    requiredEquipment: ['bodyweight'] as any[],
    movementPattern: 'horizontal_push' as const,
    targetMuscleGroup: 'Dada',
    difficultyLevel: 'intermediate' as const,
    sets: 3,
    reps: '10-15 reps',
    restSeconds: 60,
    coachingCue: '',
  };

  assert(!isExerciseEquipmentSatisfied(latPulldown, bwToolsOnly), 'Lat Pulldown is rejected for bodyweight tools');
  assert(!isExerciseEquipmentSatisfied(dbBenchPress, bwToolsOnly), 'Dumbbell Bench Press is rejected for bodyweight tools');
  assert(isExerciseEquipmentSatisfied(pushUp, bwToolsOnly), 'Push-Up is accepted for bodyweight tools');

  assert(isExerciseEquipmentSatisfied(latPulldown, gymToolsFull), 'Lat Pulldown is satisfied for full gym');
  assert(isExerciseEquipmentSatisfied(dbBenchPress, gymToolsFull), 'Dumbbell Bench Press is satisfied for full gym');
  assert(isExerciseEquipmentSatisfied(pushUp, gymToolsFull), 'Push-Up is satisfied for full gym');
}

// -------------------------------------------------------------
// TEST 4: Program Generator Output for Bodyweight-Only User
// -------------------------------------------------------------
console.log('\nTest 4: Program Generation for Bodyweight-Only User (No Pull-up Bar)');
{
  const bwUser: UserProfile = {
    id: 'bw-user-1',
    name: 'User Bodyweight',
    email: 'bw@test.com',
    createdAt: new Date().toISOString(),
    hasCompletedAssessment: true,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-26',
    streakDays: 0,
    lastActiveDate: '2026-10-26',
    assessment: {
      goal: 'general_wellness',
      level: 'intermediate',
      equipment: 'bodyweight_only',
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      physicalLimitation: 'none',
      hasPullUpBarAccess: false,
      hasDumbbells: false,
      hasBench: false,
      specificEquipment: ['bodyweight', 'mat'],
    },
    latestFitnessAssessment: {
      id: 'fa-bw',
      date: new Date().toISOString(),
      entryType: 'manual_entry',
      tests: [
        { id: 'push_up', name: 'Push-up 60s', category: 'upper_body', reps: 48, status: 'completed', measuredDate: '2026-10-26' },
        { id: 'plank', name: 'Plank 60s', category: 'core', durationSeconds: 60, status: 'completed', measuredDate: '2026-10-26' },
        { id: 'bodyweight_squat', name: 'Squat 60s', category: 'lower_body', reps: 42, status: 'completed', measuredDate: '2026-10-26' },
      ],
      dumbbellRecords: [],
    },
  };

  const baseProg = WORKOUT_PROGRAMS[0];
  const { adaptedProgram } = adaptProgramToUser(baseProg, bwUser);

  let totalExercises = 0;
  let dbCount = 0;
  let barbellCount = 0;
  let machineCount = 0;
  let cableCount = 0;
  let pullUpBarCount = 0;
  let hasWorkingWeights = false;

  adaptedProgram.schedule.forEach((day) => {
    day.exercises.forEach((ex) => {
      totalExercises++;
      const name = ex.name.toLowerCase();
      const eq = (ex.equipment || '').toLowerCase();
      const req = ex.requiredEquipment || [];

      if (name.includes('dumbbell') || eq.includes('dumbbell') || req.includes('dumbbells')) dbCount++;
      if (name.includes('barbell') || eq.includes('barbell') || req.includes('barbell')) barbellCount++;
      if (name.includes('mesin') || name.includes('machine') || req.includes('gym_machine')) machineCount++;
      if (name.includes('kabel') || name.includes('cable') || req.includes('cable_machine')) cableCount++;
      if (name.includes('palang') || name.includes('pull-up') || req.includes('pull_up_bar')) pullUpBarCount++;
      if (ex.workingWeightKg !== undefined) hasWorkingWeights = true;
    });
  });

  assert(totalExercises > 0, `Generated ${totalExercises} exercises in bodyweight program`);
  assert(dbCount === 0, `Bodyweight program contains exactly 0 dumbbell exercises (found ${dbCount})`);
  assert(barbellCount === 0, `Bodyweight program contains exactly 0 barbell exercises (found ${barbellCount})`);
  assert(machineCount === 0, `Bodyweight program contains exactly 0 machine exercises (found ${machineCount})`);
  assert(cableCount === 0, `Bodyweight program contains exactly 0 cable exercises (found ${cableCount})`);
  assert(pullUpBarCount === 0, `Bodyweight program without bar contains exactly 0 pull-up bar exercises (found ${pullUpBarCount})`);
  assert(!hasWorkingWeights, 'Bodyweight exercises have no external working weight prescribed');
}

// -------------------------------------------------------------
// TEST 5: Program Generator Output for Full Gym Access User
// -------------------------------------------------------------
console.log('\nTest 5: Program Generation for Full Gym Access User');
{
  const gymUser: UserProfile = {
    id: 'gym-user-1',
    name: 'User Gym',
    email: 'gym@test.com',
    createdAt: new Date().toISOString(),
    hasCompletedAssessment: true,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-26',
    streakDays: 0,
    lastActiveDate: '2026-10-26',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'full_gym',
      daysPerWeek: 3,
      preferredDuration: '45_60_min',
      physicalLimitation: 'none',
      hasPullUpBarAccess: true,
      hasDumbbells: true,
      hasBench: true,
      hasBarbell: true,
      dumbbellRecords: [
        {
          id: 'rec-lat-pulldown',
          exerciseName: 'Lat Pulldown Cable Machine',
          loadType: 'total_both',
          weightKg: 50,
          reps: 10,
          sets: 4,
          notes: 'Rentang gerak penuh, kontrol 2 detik',
        },
        {
          id: 'rec-leg-press',
          exerciseName: 'Leg Press 45° Mesin',
          loadType: 'total_both',
          weightKg: 100,
          reps: 10,
          sets: 4,
          notes: 'Paha 90 derajat',
        },
        {
          id: 'rec-chest-press',
          exerciseName: 'Machine Chest Press',
          loadType: 'total_both',
          weightKg: 45,
          reps: 10,
          sets: 4,
        },
      ],
    },
    latestFitnessAssessment: {
      id: 'fa-gym',
      date: new Date().toISOString(),
      entryType: 'manual_entry',
      tests: [
        { id: 'push_up', name: 'Push-up 60s', category: 'upper_body', reps: 46, status: 'completed', measuredDate: '2026-10-26' },
        { id: 'pull_up', name: 'Pull-up 60s', category: 'pull', reps: 19, status: 'completed', measuredDate: '2026-10-26' },
        { id: 'bodyweight_squat', name: 'Squat 60s', category: 'lower_body', reps: 44, status: 'completed', measuredDate: '2026-10-26' },
        { id: 'plank', name: 'Plank 60s', category: 'core', durationSeconds: 60, status: 'completed', measuredDate: '2026-10-26' },
      ],
      dumbbellRecords: [
        {
          id: 'rec-lat-pulldown',
          exerciseName: 'Lat Pulldown Cable Machine',
          loadType: 'total_both',
          weightKg: 50,
          reps: 10,
          sets: 4,
        },
        {
          id: 'rec-leg-press',
          exerciseName: 'Leg Press 45° Mesin',
          loadType: 'total_both',
          weightKg: 100,
          reps: 10,
          sets: 4,
        },
        {
          id: 'rec-chest-press',
          exerciseName: 'Machine Chest Press',
          loadType: 'total_both',
          weightKg: 45,
          reps: 10,
          sets: 4,
        },
      ],
    },
  };

  const baseProg = WORKOUT_PROGRAMS[0];
  const { adaptedProgram } = adaptProgramToUser(baseProg, gymUser);

  const allExercises = adaptedProgram.schedule.flatMap((d) => d.exercises);

  const hasMachineChestPress = allExercises.some((e) => e.name.includes('Machine Chest Press'));
  const hasLatPulldown = allExercises.some((e) => e.name.includes('Lat Pulldown'));
  const hasLegPress = allExercises.some((e) => e.name.includes('Leg Press'));

  assert(hasMachineChestPress, 'Full gym program generates Machine Chest Press');
  assert(hasLatPulldown, 'Full gym program generates Lat Pulldown rather than forcing weighted pull-ups');
  assert(hasLegPress, 'Full gym program generates Leg Press machine for lower body overload');

  // Check verified loads matching user records
  const latPulldownEx = allExercises.find((e) => e.name.includes('Lat Pulldown'));
  if (latPulldownEx) {
    assert(latPulldownEx.workingWeightKg === 50, `Lat Pulldown working weight matches user record (50 kg, got ${latPulldownEx.workingWeightKg} kg)`);
    assert(latPulldownEx.loadSource === 'user_recorded', `Lat Pulldown loadSource is user_recorded (got ${latPulldownEx.loadSource})`);
  }

  const legPressEx = allExercises.find((e) => e.name.includes('Leg Press'));
  if (legPressEx) {
    assert(legPressEx.workingWeightKg === 100, `Leg Press working weight matches user record (100 kg, got ${legPressEx.workingWeightKg} kg)`);
  }
}

// -------------------------------------------------------------
// TEST 6: Dynamic Profile Equipment Switching & Preservation
// -------------------------------------------------------------
console.log('\nTest 6: Dynamic Profile Equipment Switching & Preservation');
{
  // 1. Setup user initially in Full Gym
  const initialUser = StorageService.loginDemoUser();
  StorageService.updateBasicProfile({
    equipment: 'full_gym',
    hasDumbbells: true,
    hasBench: true,
    hasBarbell: true,
    hasPullUpBarAccess: true,
  });

  const gymState = StorageService.getCurrentUser();
  assert(gymState?.assessment?.equipment === 'full_gym', 'User successfully set to full_gym');
  assert(gymState?.assessment?.hasDumbbells === true, 'Gym user has dumbbells flag true');

  // Record an exercise completion and check streak
  if (gymState) {
    gymState.completedWorkouts = {
      '2026-10-25_day_1': {
        programId: 'beginner_foundation',
        dayNumber: 1,
        completedExercises: ['push_up', 'plank'],
        durationMinutes: 20,
        completedDate: '2026-10-25',
        completedAt: new Date().toISOString(),
      },
    };
    gymState.streakDays = 5;
    StorageService.saveCurrentUser(gymState);
  }

  // 2. Switch user to Bodyweight Only via StorageService.updateBasicProfile
  StorageService.updateBasicProfile({
    equipment: 'bodyweight_only',
    hasPullUpBarAccess: false,
  });

  const bwState = StorageService.getCurrentUser();
  assert(bwState?.assessment?.equipment === 'bodyweight_only', 'User equipment switched to bodyweight_only');
  assert(bwState?.assessment?.hasDumbbells === false, 'hasDumbbells sanitized to false for bodyweight_only');
  assert(bwState?.assessment?.hasBench === false, 'hasBench sanitized to false for bodyweight_only');
  assert(bwState?.assessment?.hasBarbell === false, 'hasBarbell sanitized to false for bodyweight_only');
  assert(bwState?.assessment?.hasPullUpBarAccess === false, 'hasPullUpBarAccess remains false');
  assert(bwState?.completedWorkouts !== undefined && Object.keys(bwState.completedWorkouts).length > 0, 'Workout history preserved after switching equipment');
  assert(bwState?.streakDays === 5, 'Streak days preserved after switching equipment');

  // Verify adapted program for newly switched bodyweight user
  const resolvedProgram = WORKOUT_PROGRAMS[0];
  const { adaptedProgram: adaptedBw } = adaptProgramToUser(resolvedProgram, bwState!);

  const anyDbInAdapted = adaptedBw.schedule.some((d) =>
    d.exercises.some((e) => e.name.toLowerCase().includes('dumbbell') || (e.equipment || '').toLowerCase().includes('dumbbell'))
  );
  assert(!anyDbInAdapted, 'Adapted program after switching to bodyweight has 0 dumbbell exercises');
}

console.log(`\n========================================`);
console.log(`Test Execution Finished: ${testsPassed} Passed, ${testsFailed} Failed.`);
if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log('All Bodyweight vs Full Gym Access Separation Tests Passed!\n');
}
