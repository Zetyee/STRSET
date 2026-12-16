import {
  adaptProgramToUser,
  getUserEquippedTools,
  getProgramById,
  evaluateMovementPatternProficiencies,
  analyzeProgressiveOverload,
  generateDataFlowDiagnosticReport,
} from './programEngine';
import { StorageService } from './storageService';
import { generateWarmupRoutine } from './warmupEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { UserProfile, UserAssessment, FitnessAssessmentSession } from '../types';

if (typeof localStorage === 'undefined') {
  const store: Record<string, string> = {};
  (globalThis as any).localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
  };
}

console.log('--- STARTING PROGRAM ENGINE & WARMUP REVISION VERIFICATION TESTS ---');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✅ PASS: ${testName}`);
  } else {
    console.error(`❌ FAIL: ${testName}`, detail || '');
  }
}

// ============================================================================
// TEST SCENARIO 1: ADVANCED USER FROM PROMPT SPECIFICATION
// Push-up: 58 reps / 60s
// Plank: 60s
// Bodyweight squat: 47 reps / 60s
// Pull-up: 25 reps / 60s
// Equipment: bodyweight + pull_up_bar
// ============================================================================
{
  const advancedAssessment: FitnessAssessmentSession = {
    id: 'test-session-advanced',
    date: '2026-10-14',
    entryType: 'manual_entry',
    tests: [
      { id: 'push_up', name: 'Push-up 60s', category: 'upper_body', movementVariation: 'Standard', status: 'completed', reps: 58, difficultyRating: 4, measuredDate: '2026-10-14' },
      { id: 'plank', name: 'Plank 60s', category: 'core', movementVariation: 'Standard', status: 'completed', durationSeconds: 60, difficultyRating: 4, measuredDate: '2026-10-14' },
      { id: 'bodyweight_squat', name: 'Squat 60s', category: 'lower_body', movementVariation: 'Standard', status: 'completed', reps: 47, difficultyRating: 4, measuredDate: '2026-10-14' },
      { id: 'pull_up', name: 'Pull-up 60s', category: 'pull', movementVariation: 'Standard', status: 'completed', reps: 25, difficultyRating: 4, measuredDate: '2026-10-14' },
    ],
  };

  const userProfile: UserProfile = {
    id: 'advanced-user-1',
    name: 'Advanced Athlete',
    email: 'athlete@example.com',
    createdAt: '2026-10-14',
    activeProgramId: 'home_calisthenics',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'bodyweight_only',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight', 'pull_up_bar'],
      hasPullUpBarAccess: true,
      hasResistanceBands: false,
      hasDumbbells: false,
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      hasNoComplaints: true,
      complaints: [],
    },
    latestFitnessAssessment: advancedAssessment,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-14',
    streakDays: 1,
    lastActiveDate: '2026-10-14',
  };

  const rawProgram = getProgramById('home_calisthenics') || WORKOUT_PROGRAMS[0];
  const { adaptedProgram, insights } = adaptProgramToUser(rawProgram, userProfile);

  // 1. Verify NO Towel pulldowns or weak back extensions exist in any day
  for (const day of adaptedProgram.schedule) {
    for (const ex of day.exercises) {
      const lower = ex.name.toLowerCase();
      assert(
        !lower.includes('towel pulldown') && !lower.includes('towel lat'),
        `No towel pulldowns for advanced puller in day ${day.dayNumber}: ${ex.name}`
      );
    }
  }

  // 2. Day 3 (Pull & Core) vertical pull should be calibrated to high-rep clean Pull-Up (ROM & tempo)
  const day3 = adaptedProgram.schedule.find((s) => s.dayNumber === 3);
  assert(Boolean(day3), 'Day 3 schedule exists');
  if (day3) {
    const pullEx = day3.exercises.find(
      (e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')
    );
    assert(Boolean(pullEx), 'Vertical pull exercise exists in Day 3');
    if (pullEx) {
      assert(
        pullEx.name.includes('Pull-Up Bersih di Palang') || pullEx.name.includes('Full ROM'),
        `Pull exercise name reflects advanced puller baseline: ${pullEx.name}`
      );
      assert(pullEx.sets === 4, `Target sets is 4 for advanced puller, got ${pullEx.sets}`);
      assert(
        pullEx.exerciseCategory === 'main_compound',
        `Pull-up is marked as main_compound category, got ${pullEx.exerciseCategory}`
      );
    }

    // Check core in day 3: 60s plank should trigger Long-Lever or Hanging Knee Raise
    const coreEx = day3.exercises.find((e) => e.movementPattern === 'core');
    assert(Boolean(coreEx), 'Core exercise exists in Day 3');
    if (coreEx) {
      assert(
        coreEx.name.includes('Hanging Leg Raise') || coreEx.name.includes('Long-Lever') || coreEx.name.includes('Hanging Knee'),
        `Core exercise is advanced lever variation: ${coreEx.name}`
      );
    }
  }

  // 3. Day 1 (Push) push-up should be calibrated to Decline / Diamond push-up with 58 baseline
  const day1 = adaptedProgram.schedule.find((s) => s.dayNumber === 1);
  if (day1) {
    const pushEx = day1.exercises.find(
      (e) => e.movementPattern === 'horizontal_push' || e.name.toLowerCase().includes('push-up')
    );
    assert(Boolean(pushEx), 'Push exercise exists in Day 1');
    if (pushEx) {
      assert(
        pushEx.name.includes('Tempo Push-Up') || pushEx.name.includes('Decline') || pushEx.name.includes('Diamond'),
        `Push-up exercise is advanced progression (Tempo/Push-Up 65), got: ${pushEx.name}`
      );
      assert(pushEx.sets === 4, `Target sets is 4, got ${pushEx.sets}`);
    }
  }

  // 4. Day 1 squat should be calibrated from 47 reps to Bulgarian split squat or tempo overload
  const legEx = day1?.exercises.find((e) => e.movementPattern === 'squat');
  assert(Boolean(legEx), 'Squat exercise exists in Day 1');
  if (legEx) {
    assert(
      legEx.name.includes('Bulgarian') || legEx.name.includes('Tempo'),
      `Squat exercise is advanced progression: ${legEx.name}`
    );
  }

  // 5. Warmup Routine Integration: Every training day has 4-5 dynamic warmup exercises attached
  for (const day of adaptedProgram.schedule) {
    if (!day.isRestDay) {
      assert(
        Boolean(day.warmupRoutine && day.warmupRoutine.length >= 4),
        `Day ${day.dayNumber} has 4+ warmup exercises attached (${day.warmupRoutine?.length})`
      );
      assert(
        (day.warmupMinutes || 0) >= 4,
        `Day ${day.dayNumber} has warmupMinutes configured: ${day.warmupMinutes}`
      );
    }
  }
}

// ============================================================================
// TEST SCENARIO 2: NOVICE USER (0 Pull-ups, 5 Push-ups)
// ============================================================================
{
  const noviceAssessment: FitnessAssessmentSession = {
    id: 'test-session-novice',
    date: '2026-10-14',
    entryType: 'manual_entry',
    tests: [
      { id: 'push_up', name: 'Push-up', category: 'upper_body', movementVariation: 'Standard', status: 'completed', reps: 5, difficultyRating: 5, measuredDate: '2026-10-14' },
      { id: 'plank', name: 'Plank', category: 'core', movementVariation: 'Standard', status: 'completed', durationSeconds: 18, difficultyRating: 5, measuredDate: '2026-10-14' },
      { id: 'bodyweight_squat', name: 'Squat', category: 'lower_body', movementVariation: 'Standard', status: 'completed', reps: 10, difficultyRating: 4, measuredDate: '2026-10-14' },
      { id: 'pull_up', name: 'Pull-up', category: 'pull', movementVariation: 'Standard', status: 'completed', reps: 0, difficultyRating: 5, measuredDate: '2026-10-14' },
    ],
  };

  const noviceUser: UserProfile = {
    id: 'novice-user-1',
    name: 'Novice Trainee',
    email: 'novice@example.com',
    createdAt: '2026-10-14',
    activeProgramId: 'home_calisthenics',
    assessment: {
      goal: 'general_wellness',
      level: 'beginner',
      equipment: 'bodyweight_only',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight'],
      hasPullUpBarAccess: false,
      hasResistanceBands: false,
      hasDumbbells: false,
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      hasNoComplaints: true,
      complaints: [],
    },
    latestFitnessAssessment: noviceAssessment,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-14',
    streakDays: 1,
    lastActiveDate: '2026-10-14',
  };

  const rawProgram = getProgramById('home_calisthenics') || WORKOUT_PROGRAMS[0];
  const { adaptedProgram } = adaptProgramToUser(rawProgram, noviceUser);

  const day3 = adaptedProgram.schedule.find((s) => s.dayNumber === 3);
  if (day3) {
    const pullEx = day3.exercises.find((e) => e.movementPattern === 'vertical_pull' || e.movementPattern === 'horizontal_pull');
    assert(Boolean(pullEx), 'Pull movement exists for novice');
    if (pullEx) {
      assert(
        pullEx.name.includes('Inverted') || pullEx.name.includes('Assisted') || pullEx.difficultyLevel === 'beginner',
        `Novice with 0 pull-ups gets safe progression (Inverted/Assisted), got: ${pullEx.name}`
      );
    }
  }

  const day1 = adaptedProgram.schedule.find((s) => s.dayNumber === 1);
  if (day1) {
    const pushEx = day1.exercises.find((e) => e.movementPattern === 'horizontal_push');
    if (pushEx) {
      assert(
        pushEx.name.includes('Incline') || pushEx.name.includes('Knee') || pushEx.difficultyLevel === 'beginner',
        `Novice with 5 push-ups gets Incline / Knee variation, got: ${pushEx.name}`
      );
    }
  }
}

// ============================================================================
// TEST SCENARIO 3: MULTI-INJURY FILTERING & JOINT PROTECTION
// User has complaints in shoulder (bahu) AND lower back (punggung_bawah)
// ============================================================================
{
  const injuredUser: UserProfile = {
    id: 'injured-user-1',
    name: 'Protected Joint User',
    email: 'rehab@example.com',
    createdAt: '2026-10-14',
    activeProgramId: 'hypertrophy_builder',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'home_dumbbells',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight', 'dumbbells', 'pull_up_bar'],
      hasPullUpBarAccess: true,
      hasResistanceBands: false,
      hasDumbbells: true,
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      hasNoComplaints: false,
      complaints: [
        {
          location: 'bahu',
          side: 'kanan',
          severityLevel: 'sedang',
          complaintType: 'nyeri',
          recoveryStatus: 'pemulihan',
        },
        {
          location: 'punggung_bawah',
          side: 'kedua_sisi',
          severityLevel: 'sedang',
          complaintType: 'kaku_terbatas',
          recoveryStatus: 'pemulihan',
        },
      ],
    },
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-14',
    streakDays: 1,
    lastActiveDate: '2026-10-14',
  };

  const rawProgram = getProgramById('hypertrophy_builder') || WORKOUT_PROGRAMS[0];
  const { adaptedProgram, insights } = adaptProgramToUser(rawProgram, injuredUser);

  assert(insights.complaintAdaptations.length > 0, 'Complaint adaptations recorded in insights');

  // Verify that exercises contraindicated for shoulder or lower back are modified
  for (const day of adaptedProgram.schedule) {
    for (const ex of day.exercises) {
      const contra = ex.contraindicatedBodyParts || [];
      assert(
        !contra.includes('bahu') && !contra.includes('punggung_bawah'),
        `Exercise ${ex.name} does not violate contraindicated joints`
      );
    }

    // Verify warm-up does not include aggressive shoulder strain
    if (day.warmupRoutine) {
      for (const w of day.warmupRoutine) {
        const contra = w.contraindicatedBodyParts || [];
        assert(
          !contra.includes('bahu') && !contra.includes('punggung_bawah'),
          `Warmup ${w.name} does not violate joint complaints`
        );
      }
    }
  }
}

// ============================================================================
// TEST SCENARIO 4: WARMUP ENGINE DYNAMIC ROUTINE GENERATION
// ============================================================================
{
  const mockDayPush = {
    dayNumber: 1,
    title: 'Push Day (Dada & Bahu)',
    focus: 'Dada, Bahu Depan, Triceps',
    isRestDay: false,
    warmupMinutes: 5,
    cooldownMinutes: 5,
    exercises: [
      {
        id: 'db-press',
        name: 'Dumbbell Flat Bench Press',
        targetMuscle: 'Pectoralis Major',
        equipment: 'Dumbbell',
        movementPattern: 'horizontal_push' as const,
        sets: 3,
        reps: '10-12',
        restSeconds: 60,
        coachingCue: 'Teknik',
      },
    ],
  };

  const pushWarmup = generateWarmupRoutine(mockDayPush, ['bodyweight', 'dumbbells'], [], 'muscle_building');
  assert(pushWarmup.length >= 4 && pushWarmup.length <= 5, `Push warmup contains 4-5 movements (${pushWarmup.length})`);
  assert(
    pushWarmup.some((w) => w.targetArea.toLowerCase().includes('bahu') || w.targetArea.toLowerCase().includes('dada') || w.name.toLowerCase().includes('arm') || w.name.toLowerCase().includes('scapular')),
    'Push warmup contains shoulder/chest activation'
  );

  const mockDayLegs = {
    dayNumber: 2,
    title: 'Legs Day (Paha & Panggul)',
    focus: 'Quadriceps, Hamstrings, Glutes',
    isRestDay: false,
    warmupMinutes: 5,
    cooldownMinutes: 5,
    exercises: [
      {
        id: 'db-squat',
        name: 'Goblet Squat',
        targetMuscle: 'Quads',
        equipment: 'Dumbbell',
        movementPattern: 'squat' as const,
        sets: 3,
        reps: '12',
        restSeconds: 60,
        coachingCue: 'Squat',
      },
    ],
  };

  const legWarmup = generateWarmupRoutine(mockDayLegs, ['bodyweight', 'dumbbells'], [], 'muscle_building');
  assert(legWarmup.length >= 4, `Leg warmup contains 4+ movements (${legWarmup.length})`);
  assert(
    legWarmup.some((w) => w.targetArea.toLowerCase().includes('panggul') || w.name.toLowerCase().includes('hip') || w.name.toLowerCase().includes('glute') || w.name.toLowerCase().includes('squat')),
    'Leg warmup contains hip/glute mobility and activation'
  );
}

// ============================================================================
// TEST SCENARIO 4: AUDIT & CLEANUP OF LOW-VALUE MOVEMENTS & PULL OVERLOAD
// ============================================================================
{
  const foundationProgram = getProgramById('beginner_foundation') || WORKOUT_PROGRAMS[0];
  const day1Exercises = foundationProgram.schedule[0].exercises;

  // 1. Verify no floor Glute Bridge or Dead Bug in default Day 1
  const exNames = day1Exercises.map((e) => e.name.toLowerCase());
  assert(
    !exNames.some((n) => n === 'glute bridge di lantai' || n === 'dead bug terkontrol'),
    'Default Day 1 does not use floor glute bridge or dead bug as main exercises'
  );

  const hasRdl = day1Exercises.some((e) => e.name.toLowerCase().includes('romanian deadlift'));
  assert(hasRdl, 'Default Day 1 includes Romanian Deadlift for effective posterior chain training');

  const hasPlank = day1Exercises.some((e) => e.name.toLowerCase().includes('forearm plank'));
  assert(hasPlank, 'Default Day 1 includes Forearm Plank for anti-extension core stimulus');

  // 2. Check advanced puller horizontal pull calibration (25 pull-ups baseline)
  const advancedUser: UserProfile = {
    id: 'adv-puller',
    name: 'Pull Master',
    email: 'pull@test.com',
    createdAt: '2026-10-18',
    activeProgramId: 'home_calisthenics',
    assessment: {
      goal: 'muscle_building',
      level: 'advanced',
      equipment: 'bodyweight_only',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight', 'pull_up_bar'],
      hasPullUpBarAccess: true,
      hasResistanceBands: false,
      hasDumbbells: false,
      daysPerWeek: 3,
      preferredDuration: '45_60_min',
      hasNoComplaints: true,
      complaints: [],
    },
    latestFitnessAssessment: {
      id: 'assess-adv',
      date: '2026-10-18',
      entryType: 'manual_entry',
      tests: [
        { id: 'pull_up', name: 'Pull-up', category: 'pull', movementVariation: 'Standard', status: 'completed', reps: 25, difficultyRating: 4, measuredDate: '2026-10-18' },
        { id: 'push_up', name: 'Push-up', category: 'upper_body', movementVariation: 'Standard', status: 'completed', reps: 40, difficultyRating: 4, measuredDate: '2026-10-18' },
        { id: 'bodyweight_squat', name: 'Squat', category: 'lower_body', movementVariation: 'Standard', status: 'completed', reps: 40, difficultyRating: 4, measuredDate: '2026-10-18' },
        { id: 'plank', name: 'Plank', category: 'core', movementVariation: 'Standard', status: 'completed', durationSeconds: 60, difficultyRating: 4, measuredDate: '2026-10-18' },
      ],
    },
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-18',
    streakDays: 1,
    lastActiveDate: '2026-10-18',
  };

  const calisthenics = getProgramById('home_calisthenics') || WORKOUT_PROGRAMS[0];
  const { adaptedProgram } = adaptProgramToUser(calisthenics, advancedUser);
  const advDay3 = adaptedProgram.schedule.find((s) => s.dayNumber === 3);
  const rowEx = advDay3?.exercises.find(
    (e) => e.movementPattern === 'horizontal_pull' || e.name.toLowerCase().includes('row')
  );

  assert(Boolean(rowEx), 'Day 3 horizontal row exercise exists');
  if (rowEx) {
    assert(
      rowEx.name.includes('Kaki Terangkat') || rowEx.sets === 4,
      `Horizontal row is calibrated with overload for 25 pull-ups athlete: ${rowEx.name} (${rowEx.sets} sets)`
    );
  }

  // 3. User with dumbbells gets Dumbbell Romanian Deadlift
  const dbUser: UserProfile = {
    ...advancedUser,
    id: 'db-trainee',
    assessment: {
      ...advancedUser.assessment!,
      goal: 'muscle_building',
      level: 'advanced',
      equipment: 'home_dumbbells',
      specificEquipment: ['bodyweight', 'dumbbells'],
      hasDumbbells: true,
      hasPullUpBarAccess: false,
    },
  };
  const { adaptedProgram: dbAdapted } = adaptProgramToUser(foundationProgram, dbUser);
  const dbDay1Hinge = dbAdapted.schedule[0].exercises.find((e) => e.movementPattern === 'hinge');
  assert(Boolean(dbDay1Hinge), 'Day 1 hinge exercise exists for dumbbell user');
  if (dbDay1Hinge) {
    assert(
      dbDay1Hinge.name.includes('Dumbbell Romanian Deadlift'),
      `Dumbbell user gets Dumbbell RDL, got: ${dbDay1Hinge.name}`
    );
  }
}

// ============================================================================
// TEST SCENARIO 5: INTENSITY PRESCRIPTION, MISMATCH CORRECTION & DIAGNOSTIC AUDIT
// User submitted:
// - 58 push-ups in 60 seconds
// - 47 bodyweight squats in 60 seconds
// - 28 pull-ups in 60 seconds
// - 60 seconds plank
// ============================================================================
{
  const assessmentSession: FitnessAssessmentSession = {
    id: 'test-session-elite',
    date: '2026-10-19',
    entryType: 'guided_test',
    tests: [
      { id: 'push_up', name: 'Push-Up 60s', category: 'upper_body', status: 'completed', reps: 58, difficultyRating: 4, measuredDate: '2026-10-19' },
      { id: 'bodyweight_squat', name: 'Squat 60s', category: 'lower_body', status: 'completed', reps: 47, difficultyRating: 4, measuredDate: '2026-10-19' },
      { id: 'pull_up', name: 'Pull-Up 60s', category: 'pull', status: 'completed', reps: 28, difficultyRating: 4, measuredDate: '2026-10-19' },
      { id: 'plank', name: 'Plank Hold', category: 'core', status: 'completed', durationSeconds: 60, difficultyRating: 4, measuredDate: '2026-10-19' },
    ],
  };

  const userProfile: UserProfile = {
    id: 'elite-calisthenics-user',
    name: 'Alex Athlete',
    email: 'alex@athlete.com',
    createdAt: '2026-10-19',
    activeProgramId: 'home_calisthenics',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'bodyweight_only',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight', 'pull_up_bar'],
      hasPullUpBarAccess: true,
      hasResistanceBands: false,
      hasDumbbells: false,
      daysPerWeek: 4,
      preferredDuration: '45_60_min',
      hasNoComplaints: true,
      complaints: [],
    },
    latestFitnessAssessment: assessmentSession,
    completedWorkouts: {},
    waterIntakeTodayMl: 1500,
    lastWaterDate: '2026-10-19',
    streakDays: 2,
    lastActiveDate: '2026-10-19',
  };

  // 1. Ability Classification by Movement Pattern (Independent Evaluation)
  const proficiencies = evaluateMovementPatternProficiencies(userProfile);
  const pushProf = proficiencies.find((p) => p.pattern === 'horizontal_push');
  const pullProf = proficiencies.find((p) => p.pattern === 'vertical_pull');
  const squatProf = proficiencies.find((p) => p.pattern === 'squat');
  const coreProf = proficiencies.find((p) => p.pattern === 'core');

  assert(Boolean(pushProf && pushProf.progressionTier === 4), 'Push evaluated to Tier 4 Elite');
  assert(Boolean(pullProf && pullProf.progressionTier === 4), 'Pull evaluated to Tier 4 Elite');
  assert(Boolean(squatProf && squatProf.progressionTier === 4), 'Squat evaluated to Tier 4 Elite');
  assert(Boolean(coreProf && coreProf.progressionTier === 4), 'Core evaluated to Tier 4 Elite');

  // 2. Program Adaptation: Selected Exercises and Explicit Intensity Prescriptions
  const rawCalisthenics = getProgramById('home_calisthenics') || WORKOUT_PROGRAMS[0];
  const { adaptedProgram, insights } = adaptProgramToUser(rawCalisthenics, userProfile);

  // Check Day 3 Vertical Pull exercise: Must NOT be standard 8-12 pull-ups leaving 16-20 RIR!
  const day3 = adaptedProgram.schedule.find((s) => s.dayNumber === 3);
  assert(Boolean(day3), 'Day 3 exists in elite schedule');
  if (day3) {
    const pullEx = day3.exercises.find((e) => e.movementPattern === 'vertical_pull');
    assert(Boolean(pullEx), 'Vertical pull exists in Day 3');
    if (pullEx) {
      assert(
        pullEx.progressionTier === 4,
        `Pull exercise is Tier 4 progression, got: Tier ${pullEx.progressionTier}`
      );
      assert(
        pullEx.rirTarget === '1–2 RIR',
        `Pull exercise target is 1-2 RIR, got: ${pullEx.rirTarget}`
      );
      assert(
        Boolean(pullEx.selectionDiagnostic),
        'Pull exercise contains selectionDiagnostic metadata'
      );
      if (pullEx.selectionDiagnostic) {
        assert(
          pullEx.selectionDiagnostic.userGoal === 'muscle_building',
          `Diagnostic userGoal recorded correctly: ${pullEx.selectionDiagnostic.userGoal}`
        );
        assert(
          pullEx.selectionDiagnostic.targetRir.includes('1–2 RIR'),
          `Diagnostic targetRir is 1-2 RIR: ${pullEx.selectionDiagnostic.targetRir}`
        );
      }
    }
  }

  // Check Day 1 Squat: Must be Single-Leg Pistol progression or Deficit Bulgarian, NOT basic air squat!
  const day1 = adaptedProgram.schedule.find((s) => s.dayNumber === 1);
  if (day1) {
    const squatEx = day1.exercises.find((e) => e.movementPattern === 'squat');
    assert(Boolean(squatEx), 'Squat exists in Day 1');
    if (squatEx) {
      assert(
        squatEx.progressionTier === 4,
        `Squat exercise is Tier 4 progression, got: Tier ${squatEx.progressionTier}`
      );
      assert(
        squatEx.name.includes('Tempo Squat') || squatEx.name.includes('Pistol') || squatEx.name.includes('Bulgarian'),
        `Squat exercise is demanding progression: ${squatEx.name}`
      );
      assert(
        squatEx.rirTarget === '1–2 RIR',
        `Squat target is 1-2 RIR: ${squatEx.rirTarget}`
      );
    }
  }

  // 3. Intensity-Mismatch Correction Rule Tests
  // Scenario A: User completes sets at top of repetition range with excessive RIR (e.g. 4 RIR observed)
  const testEx = day1?.exercises[0]!;
  const testExRepDigits = (testEx.reps.match(/\d+/g) || ['12']).map((d) => parseInt(d, 10));
  const testExTopReps = testExRepDigits[testExRepDigits.length - 1] || 12;
  const underloadedUser: UserProfile = {
    ...userProfile,
    exercisePerformanceLogs: {
      [testEx.id]: [
        {
          id: 'log-easy-1',
          exerciseId: testEx.id,
          date: '2026-10-18',
          repsCompleted: testExTopReps,
          setsCompleted: 4,
          rirObserved: 4, // Exceeded target RIR!
          formQuality: 'good',
        },
      ],
    },
  };

  const mismatchAnalysis = analyzeProgressiveOverload(testEx, underloadedUser);
  assert(
    mismatchAnalysis.isUnderchallenging === true,
    'Intensity mismatch rule flags exercise as underchallenging when RIR > target'
  );
  assert(
    mismatchAnalysis.escalationLevel === 'standard_overload',
    `Escalation level is standard_overload, got: ${mismatchAnalysis.escalationLevel}`
  );

  // Scenario B: Multiple consecutive workouts rated too easy (consecutiveEasySessionsCount >= 2)
  const chronicUnderloadedUser: UserProfile = {
    ...userProfile,
    exercisePerformanceLogs: {
      [testEx.id]: [
        {
          id: 'log-easy-2',
          exerciseId: testEx.id,
          date: '2026-10-18',
          repsCompleted: testExTopReps,
          setsCompleted: 4,
          rirObserved: 4,
          formQuality: 'good',
        },
        {
          id: 'log-easy-1',
          exerciseId: testEx.id,
          date: '2026-10-15',
          repsCompleted: testExTopReps,
          setsCompleted: 4,
          rirObserved: 3,
          formQuality: 'good',
        },
      ],
    },
  };

  const aggressiveAnalysis = analyzeProgressiveOverload(testEx, chronicUnderloadedUser);
  assert(
    aggressiveAnalysis.isUnderchallenging === true,
    'Chronic underloaded workout flagged as underchallenging'
  );
  assert(
    aggressiveAnalysis.escalationLevel === 'aggressive_escalation',
    `Aggressive escalation triggered for 2+ consecutive easy sessions, got: ${aggressiveAnalysis.escalationLevel}`
  );
  assert(
    aggressiveAnalysis.consecutiveEasySessionsCount === 2,
    `Consecutive easy sessions count is 2, got: ${aggressiveAnalysis.consecutiveEasySessionsCount}`
  );

  // Scenario C: Form breakdown / struggling -> Recovery adjustment (Deload)
  const strugglingUser: UserProfile = {
    ...userProfile,
    exercisePerformanceLogs: {
      [testEx.id]: [
        {
          id: 'log-struggle',
          exerciseId: testEx.id,
          date: '2026-10-18',
          repsCompleted: 4,
          setsCompleted: 4,
          rirObserved: 0,
          formQuality: 'struggling',
          rpeRating: 5,
        },
      ],
    },
  };

  const recoveryAnalysis = analyzeProgressiveOverload(testEx, strugglingUser);
  assert(
    recoveryAnalysis.stage === 'recovery_adjusted',
    `Struggling user receives recovery_adjusted stage, got: ${recoveryAnalysis.stage}`
  );
  assert(
    recoveryAnalysis.escalationLevel === 'deload_recovery',
    `Deload escalation triggered for form breakdown, got: ${recoveryAnalysis.escalationLevel}`
  );

  // 4. Diagnostic Summary Output Verification
  assert(
    Boolean(insights.diagnosticsSummary && insights.diagnosticsSummary.length > 0),
    `Diagnostic summary contains ${insights.diagnosticsSummary?.length} exercise entries`
  );
  const firstDiagnostic = insights.diagnosticsSummary?.[0];
  if (firstDiagnostic) {
    assert(
      Boolean(firstDiagnostic.diagnostic.selectionReason && firstDiagnostic.diagnostic.targetRir),
      `Diagnostic contains selectionReason and targetRir: ${firstDiagnostic.diagnostic.targetRir}`
    );
  }
}

// ============================================================================
// TEST SCENARIO 8: EXACT REGRESSION SCENARIO FROM USER PROMPT SPECIFICATION
// Equipment: User owns a pull-up bar.
// Day 1 assessment: Pull-ups: 28 repetitions in 60 seconds.
//
// Expected behavior:
// A. The saved profile must retain the pull-up bar selection.
// B. The saved assessment must retain the pull-up result of 28 repetitions in 60 seconds, with the correct unit and assessment type.
// C. The workout generator must receive both values from the saved user record.
// D. For a pulling-focused workout, the generator must consider pull-ups or a justified, appropriately challenging pull-up progression. It must not silently omit pulling exercises simply because an old generic template does not include them.
// E. If pull-ups are appropriate for the selected training day and program split, include them in the actual workout.
// F. If pull-ups are intentionally excluded from a particular session because of the split, fatigue, recovery, or week progression, clearly explain the reason in the session details rather than leaving the user to wonder why their pull-up bar was ignored.
// G. When the user demonstrates high capacity (such as 28 pull-ups in 60 seconds), the generator must not prescribe an unchallenging beginner movement without clear justification. It should calibrate sets, reps, tempo, load, or harder progressions to match that demonstrated capacity.
// ============================================================================
{
  // 1. Initial user setup with pull-up bar registered
  const userProfile: UserProfile = {
    id: 'regression-user-28pullups',
    name: 'Pull-Up Master',
    email: 'pullups@example.com',
    createdAt: '2026-10-19',
    activeProgramId: 'home_calisthenics',
    onboardingAccessState: 'assessment_required',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      equipment: 'bodyweight_only',
      physicalLimitation: 'none',
      specificEquipment: ['bodyweight', 'pull_up_bar'],
      hasPullUpBarAccess: true,
      hasResistanceBands: false,
      hasDumbbells: false,
      daysPerWeek: 3,
      preferredDuration: '30_45_min',
      hasNoComplaints: true,
      complaints: [],
    },
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-19',
    streakDays: 1,
    lastActiveDate: '2026-10-19',
  };

  StorageService.saveCurrentUser(userProfile);

  // A. Verify saved profile retains pull-up bar selection
  const retrievedUser = StorageService.getCurrentUser();
  assert(Boolean(retrievedUser), 'Retrieved user exists in storage');
  assert(
    retrievedUser?.assessment?.hasPullUpBarAccess === true,
    'Saved profile retains hasPullUpBarAccess = true'
  );
  assert(
    retrievedUser?.assessment?.specificEquipment?.includes('pull_up_bar') === true,
    'Saved profile retains pull_up_bar in specificEquipment'
  );

  // Verify access state before completing Day 1 assessment
  const accessBefore = StorageService.getUserAccessState(retrievedUser);
  assert(
    accessBefore === 'assessment_required',
    `Before Day 1 assessment, access state is assessment_required, got: ${accessBefore}`
  );

  // Verify Draft saving and resuming without losing progress
  StorageService.saveAssessmentDraft({
    entryType: 'manual_entry',
    manualPullUps: '28',
    manualPushUps: '35',
  });
  const draft = StorageService.getAssessmentDraft();
  assert(draft?.manualPullUps === '28', 'Draft retains pull-ups 28');
  assert(
    StorageService.getUserAccessState(StorageService.getCurrentUser()) === 'assessment_in_progress',
    'Saving draft sets access state to assessment_in_progress'
  );

  // B. Day 1 assessment with 28 pull-ups in 60s
  const day1AssessmentSession: FitnessAssessmentSession = {
    id: 'assess-pullup-28',
    date: '2026-10-19',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'push_up',
        name: 'Jumlah Push-up Bersih dalam 60 Detik',
        category: 'upper_body',
        movementVariation: 'Standard',
        reps: 35,
        difficultyRating: 4,
        status: 'completed',
        measuredDate: '2026-10-19',
      },
      {
        id: 'plank',
        name: 'Durasi Plank (Maksimal 60 Detik)',
        category: 'core',
        movementVariation: 'Standard',
        durationSeconds: 60,
        difficultyRating: 4,
        status: 'completed',
        measuredDate: '2026-10-19',
      },
      {
        id: 'bodyweight_squat',
        name: 'Jumlah Bodyweight Squat Bersih dalam 60 Detik',
        category: 'lower_body',
        movementVariation: 'Standard',
        reps: 36,
        difficultyRating: 4,
        status: 'completed',
        measuredDate: '2026-10-19',
      },
      {
        id: 'pull_up',
        name: 'Jumlah Pull-up Bersih dalam 60 Detik',
        category: 'pull',
        movementVariation: 'Overhand Grip',
        reps: 28,
        difficultyRating: 4,
        status: 'completed',
        measuredDate: '2026-10-19',
      },
    ],
  };

  // Run the 6-step transactional validation and program unlock
  const validationOutcome = StorageService.validateAndCompleteAssessment(day1AssessmentSession);
  assert(validationOutcome.success === true, '6-step assessment validation succeeds');
  const userAfterValidation = StorageService.getCurrentUser();
  assert(
    StorageService.getUserAccessState(userAfterValidation) === 'program_ready',
    'Access state unlocked to program_ready after valid assessment'
  );

  // B. Confirm saved assessment retains pull-up result of 28 repetitions in 60s
  const savedPullTest = userAfterValidation?.latestFitnessAssessment?.tests.find((t) => t.id === 'pull_up');
  assert(Boolean(savedPullTest), 'Saved assessment contains pull_up test');
  assert(savedPullTest?.reps === 28, `Pull-up test retained exact 28 reps, got: ${savedPullTest?.reps}`);
  assert(savedPullTest?.status === 'completed', 'Pull-up test status is completed');

  // C. Workout generator receives both pull-up bar and assessment from saved user record
  const toolsReceived = getUserEquippedTools(userAfterValidation?.assessment, userAfterValidation!);
  assert(toolsReceived.includes('pull_up_bar'), 'Workout generator receives pull_up_bar tool');

  // Adapt program using saved user record
  const activeProg = getProgramById(userAfterValidation?.activeProgramId || 'home_calisthenics')!;
  const { adaptedProgram } = adaptProgramToUser(activeProg, userAfterValidation!);

  // D & E & G. Check pulling-focused workout (Day 3: Pull & Core)
  const pullDay = adaptedProgram.schedule.find((d) => d.dayNumber === 3);
  assert(Boolean(pullDay), 'Day 3 exists in schedule');
  if (pullDay) {
    const pullEx = pullDay.exercises.find(
      (e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')
    );
    assert(Boolean(pullEx), 'Pulling-focused workout contains pull-up exercise');
    if (pullEx) {
      assert(
        pullEx.name.includes('Chest-to-Bar L-Sit') || pullEx.name.includes('Weighted Pull-Up') || pullEx.name.includes('Full ROM'),
        `High capacity (28 pull-ups) receives challenging elite progression: ${pullEx.name}`
      );
      assert(pullEx.progressionTier === 4, `Progression tier is 4 (overload), got: ${pullEx.progressionTier}`);
      assert(pullEx.exerciseCategory === 'main_compound', 'Exercise category is main_compound');
      assert(Boolean(pullEx.coachingCue), 'Includes coaching cue for 1-2 RIR execution');
    }
  }

  // F. Check non-pull days (e.g. Day 1 Push or Rest days) have clear pullUpExclusionRationale
  const day1 = adaptedProgram.schedule.find((d) => d.dayNumber === 1);
  assert(Boolean(day1), 'Day 1 exists');
  if (day1) {
    const day1HasPullUp = day1.exercises.some(
      (e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')
    );
    if (!day1HasPullUp) {
      assert(
        Boolean(day1.pullUpExclusionRationale),
        `Day 1 clearly explains why pull-ups are excluded in session details: "${day1.pullUpExclusionRationale}"`
      );
    }
  }

  const restDay = adaptedProgram.schedule.find((d) => d.isRestDay);
  if (restDay) {
    assert(
      Boolean(restDay.pullUpExclusionRationale),
      `Rest day explains active recovery rationale: "${restDay.pullUpExclusionRationale}"`
    );
  }

  // Diagnostic Report verification
  const diagnostic = generateDataFlowDiagnosticReport(userAfterValidation!, adaptedProgram);
  assert(diagnostic.hasPullUpBar === true, 'Diagnostic confirms hasPullUpBar = true');
  assert(diagnostic.pullUpBarReceivedByGenerator === true, 'Diagnostic confirms pullUpBarReceivedByGenerator = true');
  assert(
    diagnostic.latestAssessmentResults.some((r) => r.testId === 'pull_up' && r.reps === 28),
    'Diagnostic report contains 28 reps pull_up record'
  );
  assert(
    diagnostic.weeklyPullingPlan.pullUpExerciseFound === true,
    'Diagnostic confirms weekly pulling plan includes pull-up exercise'
  );
  assert(
    Boolean(diagnostic.weeklyPullingPlan.pullUpExclusionRationaleByDay[1]),
    'Diagnostic contains day-by-day rationale for Day 1'
  );
}

console.log(`\n========================================`);
console.log(`TEST SUMMARY: ${passedTests} / ${totalTests} PASSED`);
if (passedTests === totalTests) {
  console.log('🎉 ALL TESTS COMPLETED SUCCESSFULLY!');
} else {
  console.error(`⚠️ ${totalTests - passedTests} TESTS FAILED.`);
  process.exit(1);
}
