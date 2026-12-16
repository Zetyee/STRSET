import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptProgramToUser,
  determineExerciseLoad,
  findUserRecordedLoad,
} from './programEngine';
import { Exercise } from '../types';

type User = any;
type DumbbellSpecification = any;

const BASE_USER: User = {
  id: 'test-user-1',
  name: 'Budi Santoso',
  age: 28,
  weight: 70,
  height: 175,
  gender: 'male',
  primaryGoal: 'muscle_building',
  fitnessLevel: 'beginner',
  equipment: ['dumbbells', 'mat'],
  daysPerWeek: 3,
  timePerWorkout: 45,
  injuries: [],
  onboardingCompleted: true,
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
};

const ADJUSTABLE_DUMBBELLS: DumbbellSpecification = {
  dumbbellType: 'adjustable',
  minWeightKg: 2,
  maxWeightKg: 20,
  stepKg: 2,
  unit: 'kg',
};

const FIXED_DUMBBELLS: DumbbellSpecification = {
  dumbbellType: 'fixed',
  availableWeightsKg: [4, 8, 12],
  unit: 'kg',
};

test('Scenario 1: Home user without gym access with dumbbells & no DB Shoulder Press weight data', () => {
  const user: User = {
    ...BASE_USER,
    hasGymAccess: false,
    equipmentAccess: 'home_dumbbell',
    hasDumbbells: true,
    dumbbellConfig: ADJUSTABLE_DUMBBELLS,
    equipment: ['dumbbells', 'mat'],
    dumbbellRecords: [], // No recorded weight data
  };

  const exercise: Exercise = {
    id: 'test-db-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    targetMuscle: 'Bahu (Deltoid Depan & Samping)',
    equipment: 'Dumbbells',
    coachingCue: 'Dorong dumbbell ke atas terkontrol',
    sets: 3,
    reps: '8-12',
    restSeconds: 90,
    movementPattern: 'vertical_push',
    rirTarget: '1-2 RIR',
  };

  const loadInfo = determineExerciseLoad(exercise, user, ['dumbbells', 'mat']);

  // Must be marked as estimated load, NOT verified user recorded weight
  assert.equal(loadInfo.isEstimatedLoad, true, 'isEstimatedLoad should be true');
  assert.equal(loadInfo.hasUserRecordedWeight, false, 'hasUserRecordedWeight should be false');
  assert.equal(loadInfo.loadSource, 'estimated_baseline');

  // Must include the exact required Indonesian warning message
  const expectedWarning =
    'Anda belum mengisi data berat beban pada gerakan ini. Beban awal akan diperkirakan berdasarkan data kemampuan yang tersedia dan perlu dikonfirmasi saat latihan.';
  assert.equal(loadInfo.unfilledWeightWarning, expectedWarning);

  // Must provide Set 1 confirmation prompt
  assert.ok(
    loadInfo.firstSetConfirmationPrompt?.includes('Set 1'),
    'Should prompt user to test on Set 1'
  );

  // Working weight must be conservative (within 3-6 kg for shoulder press), clamped to adjustable step
  assert.ok(loadInfo.workingWeightKg !== undefined && loadInfo.workingWeightKg >= 2 && loadInfo.workingWeightKg <= 6);
  assert.equal(loadInfo.workingWeightKg % 2, 0, 'Adjustable step of 2kg must be respected');
});

test('Scenario 1b: Home user without bench must NOT receive mandatory bench exercises', () => {
  const userWithoutBench: User = {
    ...BASE_USER,
    hasGymAccess: false,
    equipmentAccess: 'home_dumbbell',
    hasDumbbells: true,
    dumbbellConfig: ADJUSTABLE_DUMBBELLS,
    equipment: ['dumbbells', 'mat'], // NO 'bench'
    dumbbellRecords: [],
  };

  const { adaptedProgram: program } = adaptProgramToUser('beginner_foundation', userWithoutBench);
  const allExercises = program.schedule.flatMap((day) => day.exercises);

  // Check no exercise strictly demands a bench
  for (const ex of allExercises) {
    const lowerName = ex.name.toLowerCase();
    // Incline DB Press or DB Bench Press or Bulgarian Split Squat with bench should not appear
    assert.ok(
      !lowerName.includes('incline bench') && !lowerName.includes('bangku incline'),
      `Exercise ${ex.name} requires a bench which the user does not own`
    );

    if (lowerName.includes('split squat')) {
      assert.ok(
        lowerName.includes('lantai') || lowerName.includes('static'),
        `Split squat without bench should be static floor variation: ${ex.name}`
      );
    }
  }

  // Should have floor press or floor-safe push variations
  const hasFloorPressOrPush = allExercises.some(
    (ex) =>
      ex.name.toLowerCase().includes('floor press') ||
      ex.name.toLowerCase().includes('push-up')
  );
  assert.ok(hasFloorPressOrPush, 'Should offer floor press or push-up variations when bench is unavailable');
});

test('Scenario 2: Beginner with baseline test results but no dumbbell history starts conservatively', () => {
  const beginnerUser: User = {
    ...BASE_USER,
    fitnessLevel: 'beginner',
    hasGymAccess: false,
    hasDumbbells: true,
    dumbbellConfig: ADJUSTABLE_DUMBBELLS,
    equipment: ['dumbbells', 'mat'],
    fitnessAssessment: {
      date: '2026-03-01T00:00:00.000Z',
      pushups60s: 32, // High push-up result
      pullups60s: 0,
      squats60s: 40,
      plankSeconds: 75,
      tier: 'intermediate',
    },
    dumbbellRecords: [],
  };

  // Lateral raise test - deltoids should start very light (2-4 kg), even with 32 pushups
  const lateralRaise: Exercise = {
    id: 'db-lat-raise',
    name: 'Dumbbell Lateral Raise',
    targetMuscle: 'Bahu (Lateral Deltoid)',
    equipment: 'Dumbbells',
    coachingCue: 'Angkat ke samping perlahan tanpa mengayun tubuh',
    sets: 3,
    reps: '12-15',
    restSeconds: 60,
    movementPattern: 'isolation',
  };

  const latRaiseLoad = determineExerciseLoad(lateralRaise, beginnerUser, ['dumbbells', 'mat']);
  assert.equal(latRaiseLoad.isEstimatedLoad, true);
  assert.ok(
    latRaiseLoad.workingWeightKg !== undefined && latRaiseLoad.workingWeightKg <= 4,
    `Lateral raise should be conservative 2-4 kg, got ${latRaiseLoad.workingWeightKg} kg`
  );

  // DB Shoulder Press should be conservative (4-6 kg), not excessively heavy
  const shoulderPress: Exercise = {
    id: 'db-press',
    name: 'Dumbbell Shoulder Press',
    targetMuscle: 'Bahu',
    equipment: 'Dumbbells',
    coachingCue: 'Dorong dumbbell ke atas dengan siku sedikit di depan bahu',
    sets: 3,
    reps: '8-10',
    restSeconds: 90,
    movementPattern: 'vertical_push',
  };

  const shoulderLoad = determineExerciseLoad(shoulderPress, beginnerUser, ['dumbbells', 'mat']);
  assert.equal(shoulderLoad.isEstimatedLoad, true);
  assert.ok(
    shoulderLoad.workingWeightKg !== undefined && shoulderLoad.workingWeightKg <= 6,
    `Shoulder press should start conservatively <= 6 kg, got ${shoulderLoad.workingWeightKg} kg`
  );
});

test('Scenario 3: Full gym user with dumbbell records and gym machines/cables/barbell access', () => {
  const gymUser: User = {
    ...BASE_USER,
    hasGymAccess: true,
    equipmentAccess: 'full_gym',
    hasDumbbells: true,
    equipment: ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'cables', 'machines', 'mat'],
    dumbbellRecords: [
      {
        exerciseId: 'db-one-arm-row',
        exerciseName: 'One-Arm Dumbbell Row',
        dumbbellWeightKg: 14,
        repsCompleted: 10,
        formQuality: 'good',
        rirObserved: 2,
        notes: 'Teknik stabil dan bersih',
        recordedAt: '2026-03-01T00:00:00.000Z',
      },
    ],
  };

  // 1. Tested DB exercise with user recorded weight
  const recordedRow: Exercise = {
    id: 'db-one-arm-row',
    name: 'One-Arm Dumbbell Row',
    targetMuscle: 'Punggung (Latissimus Dorsi)',
    equipment: 'Dumbbells',
    coachingCue: 'Tarik beban ke arah pinggul dengan siku merapat',
    sets: 3,
    reps: '8-12',
    restSeconds: 90,
    movementPattern: 'horizontal_pull',
  };

  const rowLoad = determineExerciseLoad(recordedRow, gymUser, gymUser.equipment);
  assert.equal(rowLoad.hasUserRecordedWeight, true, 'hasUserRecordedWeight should be true');
  assert.equal(rowLoad.isEstimatedLoad, false, 'isEstimatedLoad should be false');
  assert.equal(rowLoad.workingWeightKg, 14, 'Should use verified recorded weight 14 kg');
  assert.equal(rowLoad.unfilledWeightWarning, undefined, 'Should have no unfilled weight warning');

  // 2. Untested DB exercise in gym
  const unrecordedInclinePress: Exercise = {
    id: 'db-incline-press',
    name: 'Incline Dumbbell Press',
    targetMuscle: 'Dada Atas & Bahu Depan',
    equipment: 'Dumbbells & Bench',
    coachingCue: 'Dorong ke atas membentuk jalur busur lembut',
    sets: 3,
    reps: '8-10',
    restSeconds: 90,
    movementPattern: 'horizontal_push',
  };

  const inclineLoad = determineExerciseLoad(unrecordedInclinePress, gymUser, gymUser.equipment);
  assert.equal(inclineLoad.hasUserRecordedWeight, false);
  assert.equal(inclineLoad.isEstimatedLoad, true);
  assert.ok(inclineLoad.unfilledWeightWarning !== undefined);

  // 3. Gym program generation includes both compound barbell/machines and dumbbells
  const { adaptedProgram: gymProgram } = adaptProgramToUser('hypertrophy_builder', gymUser);
  const gymExercises = gymProgram.schedule.flatMap((day) => day.exercises);

  // Check that dumbbells are allowed alongside gym equipment
  const hasDumbbellInGym = gymExercises.some(
    (ex) =>
      ex.name.toLowerCase().includes('dumbbell') ||
      (ex.workingWeightKg !== undefined && ex.workingWeightKg > 0)
  );
  assert.ok(hasDumbbellInGym, 'Full gym users should still be able to use dumbbells where effective');
});

test('Scenario 4: User without dumbbells does NOT get mandatory dumbbell movements', () => {
  const bodyweightUser: User = {
    ...BASE_USER,
    hasGymAccess: false,
    equipmentAccess: 'bodyweight_only',
    hasDumbbells: false,
    equipment: ['mat'], // strictly no dumbbells
    dumbbellRecords: [],
  };

  const { adaptedProgram: program } = adaptProgramToUser('beginner_foundation', bodyweightUser);
  const allExercises = program.schedule.flatMap((day) => day.exercises);

  for (const ex of allExercises) {
    const lowerName = ex.name.toLowerCase();
    assert.ok(
      !lowerName.includes('dumbbell') && !lowerName.includes('dumbell'),
      `User without dumbbells received dumbbell exercise: ${ex.name}`
    );
  }
});

test('Scenario 5: Progressive Overload & Calibration respects dumbbell configuration limits', () => {
  // Test matching exercise record helper
  const userWithFixedDB: User = {
    ...BASE_USER,
    hasGymAccess: false,
    hasDumbbells: true,
    dumbbellConfig: FIXED_DUMBBELLS,
    equipment: ['dumbbells', 'mat'],
    dumbbellRecords: [
      {
        exerciseId: 'db-goblet-squat',
        exerciseName: 'Goblet Squat',
        dumbbellWeightKg: 8,
        repsCompleted: 12,
        formQuality: 'good',
        rirObserved: 2,
        recordedAt: '2026-03-01T00:00:00.000Z',
      },
    ],
  };

  const record = findUserRecordedLoad('db-goblet-squat', 'Goblet Squat', userWithFixedDB);
  assert.ok(record !== null, 'Should find recorded load for Goblet Squat');
  assert.equal(record?.weightKg, 8);
  assert.equal(record?.reps, 12);

  // Load determined should match verified 8 kg and not be estimated
  const squatExercise: Exercise = {
    id: 'db-goblet-squat',
    name: 'Goblet Squat (Dumbbell)',
    targetMuscle: 'Paha Depan (Quadriceps) & Glutes',
    equipment: 'Dumbbells',
    coachingCue: 'Pegang dumbbell di depan dada, turunkan pinggul terkontrol',
    sets: 3,
    reps: '10-12',
    restSeconds: 90,
    movementPattern: 'squat',
  };

  const squatLoad = determineExerciseLoad(squatExercise, userWithFixedDB, ['dumbbells', 'mat']);
  assert.equal(squatLoad.workingWeightKg, 8);
  assert.equal(squatLoad.hasUserRecordedWeight, true);
  assert.equal(squatLoad.isEstimatedLoad, false);
});

test('Scenario 6: Unrecorded movement utilizes relevant other recorded loads (e.g. Chest Press -> Shoulder Press)', () => {
  const userWithChestRecord: User = {
    ...BASE_USER,
    hasGymAccess: false,
    hasDumbbells: true,
    dumbbellConfig: ADJUSTABLE_DUMBBELLS,
    equipment: ['dumbbells', 'mat'],
    dumbbellRecords: [
      {
        exerciseId: 'db-chest-press',
        exerciseName: 'Dumbbell Floor Press',
        dumbbellWeightKg: 10,
        repsCompleted: 10,
        formQuality: 'good',
        recordedAt: '2026-03-01T00:00:00.000Z',
      },
    ],
  };

  const shoulderPress: Exercise = {
    id: 'db-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    targetMuscle: 'Bahu',
    equipment: 'Dumbbells',
    coachingCue: 'Dorong dumbbell ke atas dengan siku terkontrol',
    sets: 3,
    reps: '8-10',
    restSeconds: 90,
    movementPattern: 'vertical_push',
  };

  const shoulderLoad = determineExerciseLoad(shoulderPress, userWithChestRecord, ['dumbbells', 'mat']);
  // Shoulder press was not directly recorded -> must be estimated with warning
  assert.equal(shoulderLoad.isEstimatedLoad, true);
  assert.equal(shoulderLoad.hasUserRecordedWeight, false);
  assert.ok(shoulderLoad.unfilledWeightWarning !== undefined);
  // Starting load is informed by chest press ratio (~55% of 10kg = ~5.5kg -> snapped to 6kg or 4kg on 2kg step)
  assert.ok(
    shoulderLoad.workingWeightKg !== undefined && shoulderLoad.workingWeightKg >= 4 && shoulderLoad.workingWeightKg <= 6,
    `Shoulder press should be informed by chest press ratio ~55%, got ${shoulderLoad.workingWeightKg} kg`
  );
});

test('Scenario 7: Calibration through actual performance log converts estimated to verified load and enables progressive overload', () => {
  // 1. Initial state: unrecorded DB Shoulder Press
  const initialUser: User = {
    ...BASE_USER,
    hasGymAccess: false,
    hasDumbbells: true,
    dumbbellConfig: ADJUSTABLE_DUMBBELLS,
    equipment: ['dumbbells', 'mat'],
    dumbbellRecords: [],
  };

  const exercise: Exercise = {
    id: 'db-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    targetMuscle: 'Bahu',
    equipment: 'Dumbbells',
    coachingCue: 'Dorong dumbbell ke atas dengan siku terkontrol',
    sets: 3,
    reps: '8-10',
    restSeconds: 90,
    movementPattern: 'vertical_push',
  };

  const initialLoad = determineExerciseLoad(exercise, initialUser, ['dumbbells', 'mat']);
  assert.equal(initialLoad.isEstimatedLoad, true);
  assert.equal(initialLoad.hasUserRecordedWeight, false);

  // 2. User finishes workout and logs actual performance on Set 1 (confirmed 6 kg, 10 reps, 2 RIR, good form)
  const userAfterWorkout: User = {
    ...initialUser,
    exercisePerformanceLogs: {
      'db-shoulder-press': [
        {
          id: 'perf-1',
          exerciseId: 'db-shoulder-press',
          date: '2026-03-02',
          weightKg: 6,
          repsCompleted: 10,
          setsCompleted: 3,
          rpeRating: 3,
          rirObserved: 2,
          formQuality: 'good',
        },
      ],
    },
  };

  // 3. Next session determination: now verified from performance log, no warning!
  const nextSessionLoad = determineExerciseLoad(exercise, userAfterWorkout, ['dumbbells', 'mat']);
  assert.equal(nextSessionLoad.isEstimatedLoad, false, 'Next session should now be verified');
  assert.equal(nextSessionLoad.hasUserRecordedWeight, true, 'hasUserRecordedWeight should now be true');
  assert.equal(nextSessionLoad.workingWeightKg, 6, 'Working weight matches confirmed 6 kg');
  assert.equal(nextSessionLoad.unfilledWeightWarning, undefined, 'Warning must disappear once confirmed');
});

