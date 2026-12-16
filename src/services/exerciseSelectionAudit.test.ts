import {
  adaptProgramToUser,
  getProgramById,
  getCanonicalExerciseKey,
  getAlternativeExercises,
  findBestAlternativeExercise,
  getUserEquippedTools,
  SUBSTITUTION_EXERCISES,
} from './programEngine';
import {
  auditCatalogCapabilityCoverage,
  resolveCapabilityMapping,
  isCombinedSupersetName,
  getProgressiveOverloadCatalog,
} from './capabilitySyncService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { ALL_CAPABILITY_EXERCISES } from '../data/capabilitiesRegistry';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import { getExerciseVisual } from '../data/exerciseVisualRegistry';
import {
  UserProfile,
  UserAssessment,
  AvailableEquipment,
  WorkoutDuration,
  SpecificEquipment,
  FitnessAssessmentSession,
} from '../types';

let passed = 0;
let total = 0;

function assert(condition: boolean, name: string, detail?: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`✅ PASS: ${name}`);
  } else {
    console.error(`❌ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeUser(opts: {
  equipment: AvailableEquipment;
  duration?: WorkoutDuration;
  level?: 'beginner' | 'intermediate' | 'advanced';
  exp?: 'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y';
  hasBench?: boolean;
  hasPullUpBar?: boolean;
  latestFitnessAssessment?: FitnessAssessmentSession;
}): UserProfile {
  const eq = opts.equipment;
  let specificEquipment: SpecificEquipment[] = ['bodyweight', 'mat'];
  if (eq === 'home_dumbbells') {
    specificEquipment = opts.hasBench ? ['bodyweight', 'mat', 'dumbbells', 'bench'] : ['bodyweight', 'mat', 'dumbbells'];
    if (opts.hasPullUpBar) specificEquipment.push('pull_up_bar');
  } else if (eq === 'full_gym') {
    specificEquipment = [
      'bodyweight',
      'mat',
      'dumbbells',
      'barbell',
      'bench',
      'pull_up_bar',
      'resistance_bands',
      'cable_machine',
      'gym_machine',
    ];
  } else if (eq === 'bodyweight_only' && opts.hasPullUpBar) {
    specificEquipment = ['bodyweight', 'mat', 'pull_up_bar'];
  }

  const assessment: UserAssessment = {
    goal: 'muscle_building',
    level: opts.level || 'intermediate',
    trainingExperience: opts.exp || '1_to_2y',
    equipment: eq,
    specificEquipment,
    physicalLimitation: 'none',
    hasNoComplaints: true,
    complaints: [],
    hasDumbbells: eq !== 'bodyweight_only',
    hasBench: eq === 'full_gym' ? true : Boolean(opts.hasBench),
    hasBarbell: eq === 'full_gym',
    hasPullUpBarAccess: eq === 'full_gym' ? true : Boolean(opts.hasPullUpBar),
    daysPerWeek: 4,
    preferredDuration: opts.duration || '45_60_min',
    selectedSplit: 'split_ppl' as any,
  };

  return {
    id: `audit-${eq}-${opts.exp || '1_to_2y'}`,
    name: 'Audit Athlete',
    email: 'audit@startset.id',
    createdAt: '2026-11-16',
    activeProgramId: 'split_ppl',
    assessment,
    latestFitnessAssessment: opts.latestFitnessAssessment,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-11-16',
    streakDays: 0,
    lastActiveDate: '2026-11-16',
  };
}

console.log('--- STARTING EXERCISE SELECTION & CATALOG AUDIT TESTS ---');

const SPLITS = ['split_full_body', 'split_ppl', 'split_upper_lower', 'split_body_part'] as const;

// ============================================================================
// SCENARIO A: FULL GYM PRIORITY (WITH AND WITHOUT DAY 1 TESTS) & VISUAL SYNC
// ============================================================================
{
  const forbiddenForFullGym = [
    'dumbbell pullover',
    'floor fly',
    'floor press',
    'floor tricep',
    'pike push-up',
    'triceps kickback',
    'tricep kickback',
    'incline wall',
    'knee push-up',
  ];

  // Test full_gym user WITHOUT any Day 1 assessment tests
  const gymNoTestUser = makeUser({
    equipment: 'full_gym',
    duration: '45_60_min',
    level: 'intermediate',
    exp: '1_to_2y',
    latestFitnessAssessment: undefined,
  });

  // Also test full_gym user WITH skipped Day 1 tests
  const gymSkippedTestUser = makeUser({
    equipment: 'full_gym',
    duration: '45_60_min',
    level: 'intermediate',
    exp: '1_to_2y',
    latestFitnessAssessment: {
      id: 'fa-skipped',
      date: '2026-11-16',
      entryType: 'manual_entry',
      tests: [
        { id: 'push_up', name: 'Push-up', category: 'upper_body', status: 'skipped', measuredDate: '2026-11-16' },
        { id: 'pull_up', name: 'Pull-up', category: 'pull', status: 'skipped', measuredDate: '2026-11-16' },
        { id: 'bodyweight_squat', name: 'Squat', category: 'lower_body', status: 'skipped', measuredDate: '2026-11-16' },
      ],
    },
  });

  for (const [label, user] of [
    ['No Day 1 Test', gymNoTestUser],
    ['Skipped Day 1 Test', gymSkippedTestUser],
  ] as const) {
    for (const splitId of SPLITS) {
      const prog = getProgramById(splitId)!;
      const { adaptedProgram } = adaptProgramToUser(prog, user);
      const exercises = adaptedProgram.schedule.filter((d) => !d.isRestDay).flatMap((d) => d.exercises);

      const offending = exercises.filter((ex) => {
        const lower = ex.name.toLowerCase();
        return forbiddenForFullGym.some((bad) => lower.includes(bad));
      });

      assert(
        offending.length === 0,
        `Scenario A (${label}) ${splitId}: ZERO floor/mat/wall impractical movements for full_gym`,
        offending.map((e) => e.name).join(' | ')
      );

      const hasMachineCableOrBarbell = exercises.some((ex) => {
        const reqs = ex.requiredEquipment || [];
        return reqs.includes('gym_machine') || reqs.includes('cable_machine') || reqs.includes('barbell');
      });
      assert(
        hasMachineCableOrBarbell,
        `Scenario A (${label}) ${splitId}: Prioritizes machines, cables, and barbells`
      );
    }
  }

  // Verify PPL + Body Part Split cover major gym staples properly
  const pplGym = adaptProgramToUser(getProgramById('split_ppl')!, gymNoTestUser).adaptedProgram;
  const pplAll = pplGym.schedule.filter((d) => !d.isRestDay).flatMap((d) => d.exercises).map((e) => e.name.toLowerCase());
  assert(
    pplAll.some((n) => n.includes('machine chest press') || n.includes('barbell flat bench press')),
    'Scenario A: PPL full_gym selects Machine Chest Press or Barbell Bench Press'
  );
  assert(
    pplAll.some((n) => n.includes('lat pulldown')) && pplAll.some((n) => n.includes('seated cable row') || n.includes('chest-supported row') || n.includes('barbell bent-over row')),
    'Scenario A: PPL full_gym selects Lat Pulldown & Cable/Machine/Barbell Row'
  );
  assert(
    pplAll.some((n) => n.includes('leg press') || n.includes('barbell back squat') || n.includes('smith machine squat')) &&
      pplAll.some((n) => n.includes('seated leg curl') || n.includes('barbell romanian deadlift')),
    'Scenario A: PPL full_gym selects Leg Press/Squat & Seated Leg Curl/Barbell RDL'
  );
  assert(
    pplAll.some((n) => n.includes('cable triceps pushdown') || n.includes('skull crusher') || n.includes('overhead cable triceps')) &&
      pplAll.some((n) => n.includes('cable biceps curl') || n.includes('preacher curl') || n.includes('hammer curl')),
    'Scenario A: PPL full_gym prioritizes Cable/Preacher/Skull Crusher/Hammer arm movements'
  );

  // Verify visual registry fix for Lat Pulldown & Gym Machines
  const latVis = getExerciseVisual({
    name: 'Lat Pulldown Cable Machine (Rentang Penuh)',
    movementPattern: 'vertical_pull',
    equipment: 'Cable Lat Pulldown Machine',
  });
  assert(
    latVis.id === 'lat-pulldown-cable',
    `Scenario A Visual Registry: Lat Pulldown maps to '${latVis.id}' (never 'floor-lat-pull')`
  );
  const calfVis = getExerciseVisual({
    name: 'Standing Calf Raise Machine',
    movementPattern: 'isolation',
    equipment: 'Standing Calf Raise Machine',
  });
  assert(
    calfVis.id === 'calf-raise',
    `Scenario A Visual Registry: Standing Calf Raise Machine maps cleanly to '${calfVis.id}'`
  );
}

// ============================================================================
// SCENARIO B: EXPERIENCE TIERS, DAY 1 TESTS, CAPABILITIES & PO HISTORY SYNC
// ============================================================================
{
  const beginnerNoTest = makeUser({
    equipment: 'full_gym',
    level: 'beginner',
    exp: 'beginner_under_6m',
    duration: '30_45_min',
  });
  const advancedNoTest = makeUser({
    equipment: 'full_gym',
    level: 'advanced',
    exp: 'above_2y',
    duration: '30_45_min',
  });

  const begAdapt = adaptProgramToUser(getProgramById('split_ppl')!, beginnerNoTest);
  const advAdapt = adaptProgramToUser(getProgramById('split_ppl')!, advancedNoTest);

  const begDay1Weight = begAdapt.adaptedProgram.schedule[0].exercises[0].workingWeightKg || 0;
  const advDay1Weight = advAdapt.adaptedProgram.schedule[0].exercises[0].workingWeightKg || 0;

  assert(
    advDay1Weight > begDay1Weight,
    `Scenario B: Advanced (>2y) starts higher than Beginner (<6m) even without Day 1 test (${begDay1Weight} kg vs ${advDay1Weight} kg)`
  );

  const begProfPush = begAdapt.insights.movementProficiencies?.find((p) => p.pattern === 'horizontal_push');
  const advProfPush = advAdapt.insights.movementProficiencies?.find((p) => p.pattern === 'horizontal_push');
  assert(
    (advProfPush?.progressionTier || 0) > (begProfPush?.progressionTier || 0),
    `Scenario B: Movement proficiency reflects experience tier (${begProfPush?.progressionTier} vs ${advProfPush?.progressionTier})`
  );

  // Also check PO log weight propagation
  const withPoHistory = makeUser({
    equipment: 'full_gym',
    level: 'intermediate',
    exp: '1_to_2y',
    duration: '30_45_min',
  });
  withPoHistory.exercisePerformanceLogs = {
    machine_chest_press: [
      {
        id: 'po-mcp-1',
        userId: withPoHistory.id,
        exerciseId: 'machine_chest_press',
        exerciseName: 'Machine Chest Press',
        date: '2026-11-14',
        recordedAt: '2026-11-14T10:00:00.000Z',
        setsCompleted: 4,
        repsCompleted: 12,
        weightKg: 65,
        formQuality: 'good',
        rirObserved: 2,
        isValidated: true,
      },
    ],
  };
  const poAdapted = adaptProgramToUser(getProgramById('split_ppl')!, withPoHistory).adaptedProgram;
  const chestPressEx = poAdapted.schedule[0].exercises.find((e) =>
    getCanonicalExerciseKey(e) === 'machine_chest_press'
  );
  assert(
    Boolean(chestPressEx) && (chestPressEx?.workingWeightKg || 0) >= 65,
    `Scenario B: PO history weight (65 kg) propagates cleanly to adapted Machine Chest Press (got ${chestPressEx?.workingWeightKg} kg)`
  );
}

// ============================================================================
// SCENARIO C: ZERO COMBINED SUPERSETS, ZERO DUPLICATES & HYPERTROPHY ORDER
// ============================================================================
{
  // Static check: 0 combined supersets anywhere in WORKOUT_PROGRAMS
  let combinedCount = 0;
  for (const prog of WORKOUT_PROGRAMS) {
    for (const day of prog.schedule) {
      for (const ex of day.exercises) {
        if (isCombinedSupersetName(ex.name)) {
          combinedCount++;
        }
      }
    }
  }
  assert(combinedCount === 0, `Scenario C: Static WORKOUT_PROGRAMS has 0 combined supersets (found ${combinedCount})`);

  const gymUser = makeUser({ equipment: 'full_gym', duration: '45_60_min', level: 'intermediate', exp: '1_to_2y' });
  const getRank = (name: string, cat?: string, pat?: string): number => {
    const l = name.toLowerCase();
    if (pat === 'core' || cat === 'core') return 3;
    if (l.includes('calf') || l.includes('betis')) return 2;
    if (cat === 'main_compound') return 0;
    return 1;
  };

  for (const splitId of SPLITS) {
    const adapted = adaptProgramToUser(getProgramById(splitId)!, gymUser).adaptedProgram;
    for (const day of adapted.schedule) {
      if (day.isRestDay || day.exercises.length < 2) continue;

      const ranks = day.exercises.map((e) => getRank(e.name, e.exerciseCategory, e.movementPattern));
      let isNonDecreasing = true;
      for (let i = 1; i < ranks.length; i++) {
        if (ranks[i] < ranks[i - 1]) {
          isNonDecreasing = false;
          break;
        }
      }
      assert(
        isNonDecreasing,
        `Scenario C Hypertrophy Order: ${splitId} Day ${day.dayNumber} places compounds -> accessories -> calves -> core`,
        day.exercises.map((e, idx) => `${e.name}[r=${ranks[idx]}]`).join(' | ')
      );
    }
  }
}

// ============================================================================
// SCENARIO D: REAL DURATION SCALING 20_30_min < 30_45_min < 45_60_min
// ============================================================================
{
  const p20 = adaptProgramToUser(getProgramById('split_ppl')!, makeUser({ equipment: 'full_gym', duration: '20_30_min' })).adaptedProgram;
  const p30 = adaptProgramToUser(getProgramById('split_ppl')!, makeUser({ equipment: 'full_gym', duration: '30_45_min' })).adaptedProgram;
  const p45 = adaptProgramToUser(getProgramById('split_ppl')!, makeUser({ equipment: 'full_gym', duration: '45_60_min' })).adaptedProgram;

  const d20 = p20.schedule.find((d) => !d.isRestDay)!;
  const d30 = p30.schedule.find((d) => !d.isRestDay)!;
  const d45 = p45.schedule.find((d) => !d.isRestDay)!;

  assert(
    (d20.estimatedMinutes || 0) <= 30 &&
      (d30.estimatedMinutes || 0) > (d20.estimatedMinutes || 0) &&
      (d45.estimatedMinutes || 0) > (d30.estimatedMinutes || 0) &&
      (d45.estimatedMinutes || 0) <= 60,
    `Scenario D: Duration scales strictly 20_30 (${d20.estimatedMinutes}m) < 30_45 (${d30.estimatedMinutes}m) < 45_60 (${d45.estimatedMinutes}m)`
  );
  assert(
    d45.exercises.length >= d30.exercises.length && d30.exercises.length >= d20.exercises.length,
    `Scenario D: Exercise count grows with duration (${d20.exercises.length} <= ${d30.exercises.length} <= ${d45.exercises.length})`
  );
}

// ============================================================================
// SCENARIO E: 3-WAY SYNC & SMART ALTERNATIVE SUBSTITUTION
// ============================================================================
{
  const audit = auditCatalogCapabilityCoverage(WORKOUT_PROGRAMS, SUBSTITUTION_EXERCISES, GYM_ASSESSMENT_EXERCISES);
  assert(
    audit.unmappedSingleExercises.length === 0 && audit.flaggedSupersets.length === 0,
    `Scenario E 3-Way Audit: 0 unmapped exercises & 0 combined supersets (checked ${audit.totalChecked})`
  );

  const gymUser = makeUser({ equipment: 'full_gym', duration: '45_60_min' });
  const poCatalog = getProgressiveOverloadCatalog(gymUser, getProgramById('split_ppl')!);
  const poIds = new Set(poCatalog.map((c) => c.id));
  assert(
    ALL_CAPABILITY_EXERCISES.every((def) => poIds.has(def.id)) &&
      GYM_ASSESSMENT_EXERCISES.length === 44 &&
      GYM_ASSESSMENT_EXERCISES.every((g) => poIds.has(g.id)),
    `Scenario E 3-Way PO Sync: All ${ALL_CAPABILITY_EXERCISES.length} capability defs + 44 gym defs exposed in PO catalog`
  );

  // Verify smart substitution for full_gym prioritizes gym machines/cables/barbells above floor drills
  const chestPressSample = SUBSTITUTION_EXERCISES.horizontal_push.find((e) => e.id === 'sub-machine-chest-press')!;
  const alts = getAlternativeExercises(chestPressSample, gymUser);
  assert(
    alts.length >= 2 &&
      alts.every((a) => {
        const reqs = a.requiredEquipment || [];
        return reqs.includes('barbell') || reqs.includes('gym_machine') || reqs.includes('cable_machine') || (reqs.includes('dumbbells') && reqs.includes('bench'));
      }) &&
      alts.every((a) => getCanonicalExerciseKey(a) !== getCanonicalExerciseKey(chestPressSample)),
    `Scenario E Smart Swap (Chest Press in Full Gym): Top alternatives use gym gear & never duplicate`,
    alts.map((a) => a.name).join(' | ')
  );

  const userTools = getUserEquippedTools(gymUser.assessment, gymUser);
  const swapEx = findBestAlternativeExercise(
    chestPressSample,
    userTools,
    [],
    new Set([chestPressSample.id]),
    new Set([getCanonicalExerciseKey(chestPressSample)])
  );
  assert(
    Boolean(swapEx) &&
      !swapEx!.name.toLowerCase().includes('floor') &&
      !swapEx!.name.toLowerCase().includes('matras'),
    `Scenario E findBestAlternativeExercise avoids floor drills when full_gym gear exists (got ${swapEx?.name})`
  );
}

// ============================================================================
// SCENARIO F: HOME DUMBBELLS (WITH/WITHOUT BENCH) & STRICT BODYWEIGHT PURITY
// ============================================================================
{
  const homeNoBench = makeUser({ equipment: 'home_dumbbells', hasBench: false, duration: '30_45_min' });
  const homeWithBench = makeUser({ equipment: 'home_dumbbells', hasBench: true, duration: '30_45_min' });
  const strictBw = makeUser({ equipment: 'bodyweight_only', hasBench: false, hasPullUpBar: false, duration: '30_45_min' });

  for (const splitId of SPLITS) {
    const noBenchEx = adaptProgramToUser(getProgramById(splitId)!, homeNoBench)
      .adaptedProgram.schedule.filter((d) => !d.isRestDay)
      .flatMap((d) => d.exercises);
    assert(
      noBenchEx.every((e) => {
        const reqs = e.requiredEquipment || [];
        return !reqs.includes('bench') && !reqs.includes('barbell') && !reqs.includes('cable_machine') && !reqs.includes('gym_machine');
      }),
      `Scenario F Home DB (No Bench) ${splitId}: Strict purity — zero bench/barbell/cable/machine`
    );

    const bwEx = adaptProgramToUser(getProgramById(splitId)!, strictBw)
      .adaptedProgram.schedule.filter((d) => !d.isRestDay)
      .flatMap((d) => d.exercises);
    assert(
      bwEx.every((e) => {
        const reqs = e.requiredEquipment || ['bodyweight'];
        return reqs.every((r) => r === 'bodyweight' || r === 'mat') && e.workingWeightKg === undefined;
      }),
      `Scenario F Bodyweight Only ${splitId}: Strict purity — zero external weights or gym equipment`
    );
  }

  const withBenchUpp = adaptProgramToUser(getProgramById('split_upper_lower')!, homeWithBench)
    .adaptedProgram.schedule.filter((d) => !d.isRestDay)
    .flatMap((d) => d.exercises)
    .map((e) => e.name.toLowerCase());
  assert(
    withBenchUpp.some((n) => n.includes('bench press')) && !withBenchUpp.some((n) => n.includes('floor press')),
    'Scenario F Home DB (With Bench): Upgrades Floor Press cleanly to Bench Press'
  );
}

console.log(`\nSUMMARY: ${passed}/${total} exercise selection & catalog audit tests passed.`);
if (passed !== total) {
  process.exit(1);
}
