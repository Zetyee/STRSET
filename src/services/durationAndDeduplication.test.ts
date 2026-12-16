import {
  adaptProgramToUser,
  getProgramById,
  getCanonicalExerciseKey,
  estimateSessionDurationMinutes,
  SUBSTITUTION_EXERCISES,
} from './programEngine';
import {
  resolveCapabilityMapping,
  auditCatalogCapabilityCoverage,
} from './capabilitySyncService';
import { StorageService } from './storageService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import {
  UserProfile,
  UserAssessment,
  WorkoutDuration,
  AvailableEquipment,
  SpecificEquipment,
  WorkoutDay,
  FitnessAssessmentSession,
} from '../types';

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

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, name: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✅ PASS: ${name}`);
  } else {
    console.error(`❌ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function buildEquipmentAssessment(
  equipment: AvailableEquipment,
  duration: WorkoutDuration,
  splitId: string
): UserAssessment {
  let specificEquipment: SpecificEquipment[] = ['bodyweight'];
  if (equipment === 'home_dumbbells') {
    specificEquipment = ['bodyweight', 'dumbbells', 'bench'];
  } else if (equipment === 'full_gym') {
    specificEquipment = [
      'bodyweight',
      'dumbbells',
      'barbell',
      'bench',
      'pull_up_bar',
      'cable_machine',
      'gym_machine',
    ];
  }

  return {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment,
    physicalLimitation: 'none',
    specificEquipment,
    hasDumbbells: equipment !== 'bodyweight_only',
    hasBench: equipment !== 'bodyweight_only',
    hasBarbell: equipment === 'full_gym',
    hasPullUpBarAccess: equipment === 'full_gym',
    daysPerWeek: splitId === 'split_ppl' ? 6 : splitId === 'split_body_part' ? 5 : 4,
    preferredDuration: duration,
    selectedSplit: splitId as any,
    hasNoComplaints: true,
    complaints: [],
  };
}

function buildUser(
  equipment: AvailableEquipment,
  duration: WorkoutDuration,
  splitId: string,
  latestFitnessAssessment?: FitnessAssessmentSession
): UserProfile {
  return {
    id: `dur-user-${equipment}-${splitId}`,
    name: 'Test Athlete',
    email: 'athlete@startset.id',
    createdAt: '2026-10-14',
    activeProgramId: splitId,
    assessment: buildEquipmentAssessment(equipment, duration, splitId),
    latestFitnessAssessment,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-10-14',
    streakDays: 0,
    lastActiveDate: '2026-10-14',
  };
}

function totalSetsInDay(day: WorkoutDay): number {
  return day.exercises.reduce((sum, ex) => sum + (Number(ex.sets) || 0), 0);
}

console.log('--- STARTING DURATION ADAPTATION & DEDUPLICATION TESTS ---');

const SPLITS = ['split_full_body', 'split_ppl', 'split_upper_lower', 'split_body_part'] as const;
const EQUIPMENTS: AvailableEquipment[] = ['bodyweight_only', 'home_dumbbells', 'full_gym'];
const DURATIONS: WorkoutDuration[] = ['20_30_min', '30_45_min', '45_60_min'];

// ============================================================================
// 1. ZERO DUPLICATE EXERCISES ACROSS ALL SPLITS, EQUIPMENTS & DURATIONS
// ============================================================================
{
  for (const splitId of SPLITS) {
    const rawProgram = getProgramById(splitId);
    assert(Boolean(rawProgram), `Program ${splitId} exists`);
    if (!rawProgram) continue;

    for (const eq of EQUIPMENTS) {
      for (const dur of DURATIONS) {
        const user = buildUser(eq, dur, splitId);
        const { adaptedProgram } = adaptProgramToUser(rawProgram, user);

        for (const day of adaptedProgram.schedule) {
          if (day.isRestDay) continue;

          const seenNames = new Set<string>();
          const seenCanonical = new Set<string>();

          for (const ex of day.exercises) {
            const normName = ex.name.trim().toLowerCase();
            const canon = getCanonicalExerciseKey(ex);

            assert(
              !seenNames.has(normName),
              `No duplicate exact name in ${splitId}/${eq}/${dur} Day ${day.dayNumber}: ${ex.name}`
            );
            seenNames.add(normName);

            assert(
              !seenCanonical.has(canon),
              `No duplicate canonical movement in ${splitId}/${eq}/${dur} Day ${day.dayNumber}: ${ex.name} (key=${canon})`
            );
            seenCanonical.add(canon);
          }
        }
      }
    }
  }
}

// ============================================================================
// 2. SPECIFIC REGRESSION CHECKS: PPL PULL A / PUSH B & BODY PART CHEST
// ============================================================================
{
  const pplRaw = getProgramById('split_ppl')!;
  const pplGym = buildUser('full_gym', '30_45_min', 'split_ppl');
  const { adaptedProgram: pplAdapted } = adaptProgramToUser(pplRaw, pplGym);

  const pplDay2 = pplAdapted.schedule.find((d) => d.dayNumber === 2)!; // Pull A
  const rowKeys = new Set(['seated_cable_row', 'chest_supported_row', 'barbell_row']);
  const rowCountDay2 = pplDay2.exercises.filter((e) => rowKeys.has(getCanonicalExerciseKey(e))).length;
  assert(
    rowCountDay2 === 1,
    `PPL Day 2 (Pull A) has exactly 1 horizontal cable/machine row (found ${rowCountDay2})`,
    pplDay2.exercises.map((e) => e.name).join(' | ')
  );
  const hasRearDeltDay2 = pplDay2.exercises.some((e) => {
    const lower = e.name.toLowerCase();
    return (
      lower.includes('rear delt') ||
      lower.includes('face pull') ||
      lower.includes('reverse fly') ||
      lower.includes('reverse pec deck')
    );
  });
  assert(
    hasRearDeltDay2,
    `PPL Day 2 preserves specialized rear delt / reverse pec deck slot instead of duplicating Seated Cable Row`,
    pplDay2.exercises.map((e) => e.name).join(' | ')
  );

  const pplDay5 = pplAdapted.schedule.find((d) => d.dayNumber === 5)!; // Push B
  const flatChestKeys = new Set(['machine_chest_press', 'barbell_bench_press', 'dumbbell_bench_press:flat']);
  const chestPressCountDay5 = pplDay5.exercises.filter((e) =>
    flatChestKeys.has(getCanonicalExerciseKey(e))
  ).length;
  assert(
    chestPressCountDay5 <= 1,
    `PPL Day 5 (Push B) has at most 1 flat chest press (found ${chestPressCountDay5})`,
    pplDay5.exercises.map((e) => e.name).join(' | ')
  );

  const bodyPartRaw = getProgramById('split_body_part')!;
  const bpGym = buildUser('full_gym', '45_60_min', 'split_body_part');
  const { adaptedProgram: bpAdapted } = adaptProgramToUser(bodyPartRaw, bpGym);
  const bpDay1 = bpAdapted.schedule.find((d) => d.dayNumber === 1)!; // Chest
  const bpDay1MachineChestCount = bpDay1.exercises.filter(
    (e) => getCanonicalExerciseKey(e) === 'machine_chest_press'
  ).length;
  assert(
    bpDay1MachineChestCount <= 1,
    `Body Part Day 1 (Chest) does not duplicate Machine Chest Press (found ${bpDay1MachineChestCount})`,
    bpDay1.exercises.map((e) => e.name).join(' | ')
  );
}

// ============================================================================
// 3. DURATION PROGRESSION & BOUNDS ACROSS ALL SPLITS & EQUIPMENTS
// ============================================================================
{
  for (const splitId of SPLITS) {
    const rawProgram = getProgramById(splitId)!;

    for (const eq of EQUIPMENTS) {
      const p20 = adaptProgramToUser(rawProgram, buildUser(eq, '20_30_min', splitId)).adaptedProgram;
      const p30 = adaptProgramToUser(rawProgram, buildUser(eq, '30_45_min', splitId)).adaptedProgram;
      const p45 = adaptProgramToUser(rawProgram, buildUser(eq, '45_60_min', splitId)).adaptedProgram;

      const trainingDays20 = p20.schedule.filter((d) => !d.isRestDay);
      const trainingDays30 = p30.schedule.filter((d) => !d.isRestDay);
      const trainingDays45 = p45.schedule.filter((d) => !d.isRestDay);

      for (let i = 0; i < trainingDays30.length; i++) {
        const d20 = trainingDays20[i];
        const d30 = trainingDays30[i];
        const d45 = trainingDays45[i];

        const est20 =
          d20.estimatedMinutes ??
          estimateSessionDurationMinutes(
            d20.exercises,
            d20.warmupRoutine,
            d20.warmupMinutes,
            d20.cooldownMinutes,
            '20_30_min',
            eq === 'full_gym'
          ).estimatedMinutes;
        const est30 =
          d30.estimatedMinutes ??
          estimateSessionDurationMinutes(
            d30.exercises,
            d30.warmupRoutine,
            d30.warmupMinutes,
            d30.cooldownMinutes,
            '30_45_min',
            eq === 'full_gym'
          ).estimatedMinutes;
        const est45 =
          d45.estimatedMinutes ??
          estimateSessionDurationMinutes(
            d45.exercises,
            d45.warmupRoutine,
            d45.warmupMinutes,
            d45.cooldownMinutes,
            '45_60_min',
            eq === 'full_gym'
          ).estimatedMinutes;

        assert(est20 <= 30, `${splitId}/${eq} Day ${d20.dayNumber} 20_30_min fits <= 30m (got ${est20}m)`);
        assert(
          est30 > est20,
          `${splitId}/${eq} Day ${d30.dayNumber} 30_45_min (${est30}m) > 20_30_min (${est20}m)`
        );
        assert(
          est30 >= 30 && est30 <= 45,
          `${splitId}/${eq} Day ${d30.dayNumber} 30_45_min fits 30-45m (got ${est30}m)`
        );
        assert(
          est45 > est30,
          `${splitId}/${eq} Day ${d45.dayNumber} 45_60_min (${est45}m) > 30_45_min (${est30}m)`
        );
        assert(
          est45 >= 45 && est45 <= 60,
          `${splitId}/${eq} Day ${d45.dayNumber} 45_60_min fits 45-60m (got ${est45}m)`
        );

        const sets20 = totalSetsInDay(d20);
        const sets30 = totalSetsInDay(d30);
        const sets45 = totalSetsInDay(d45);

        assert(
          sets45 > sets30 || d45.exercises.length > d30.exercises.length,
          `${splitId}/${eq} Day ${d45.dayNumber} 45_60_min adds real workload over 30_45_min (sets ${sets30}->${sets45}, ex ${d30.exercises.length}->${d45.exercises.length})`
        );
        assert(
          sets30 >= sets20 && (sets30 > sets20 || d30.exercises.length >= d20.exercises.length),
          `${splitId}/${eq} Day ${d30.dayNumber} 30_45_min has >= workload vs 20_30_min (sets ${sets20}->${sets30}, ex ${d20.exercises.length}->${d30.exercises.length})`
        );
      }
    }
  }
}

// ============================================================================
// 4. HIGH-CAPABILITY ATHLETE & CAPABILITY MAPPING INTEGRITY
// ============================================================================
{
  const highCapSession: FitnessAssessmentSession = {
    id: 'high-cap-duration',
    date: '2026-10-14',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'push_up',
        name: 'Push-up',
        category: 'upper_body',
        movementVariation: 'Standard',
        status: 'completed',
        reps: 58,
        difficultyRating: 4,
        measuredDate: '2026-10-14',
      },
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        movementVariation: 'Standard',
        status: 'completed',
        durationSeconds: 60,
        difficultyRating: 4,
        measuredDate: '2026-10-14',
      },
      {
        id: 'bodyweight_squat',
        name: 'Squat',
        category: 'lower_body',
        movementVariation: 'Standard',
        status: 'completed',
        reps: 47,
        difficultyRating: 4,
        measuredDate: '2026-10-14',
      },
      {
        id: 'pull_up',
        name: 'Pull-up',
        category: 'pull',
        movementVariation: 'Standard',
        status: 'completed',
        reps: 25,
        difficultyRating: 4,
        measuredDate: '2026-10-14',
      },
    ],
  };

  for (const dur of ['30_45_min', '45_60_min'] as WorkoutDuration[]) {
    const bwUser = buildUser('bodyweight_only', dur, 'split_upper_lower', highCapSession);
    bwUser.assessment!.specificEquipment = ['bodyweight', 'pull_up_bar'];
    bwUser.assessment!.hasPullUpBarAccess = true;

    const { adaptedProgram } = adaptProgramToUser(getProgramById('split_upper_lower')!, bwUser);
    const allExercises = adaptedProgram.schedule.filter((d) => !d.isRestDay).flatMap((d) => d.exercises);

    const hasAdvancedPush = allExercises.some((e) => {
      const lower = e.name.toLowerCase();
      return (
        lower.includes('archer') ||
        lower.includes('decline') ||
        lower.includes('diamond') ||
        lower.includes('pseudo') ||
        lower.includes('dip')
      );
    });
    assert(hasAdvancedPush, `High-cap BW user in ${dur} retains challenging push progression`);

    for (const ex of allExercises) {
      const mapped = resolveCapabilityMapping({
        exerciseId: ex.id,
        exerciseName: ex.name,
        equipment: ex.equipment,
      });
      assert(Boolean(mapped), `Capability mapping resolves for "${ex.name}" in ${dur}`, `id=${ex.id}`);
    }
  }

  const catalogAudit = auditCatalogCapabilityCoverage(
    WORKOUT_PROGRAMS,
    SUBSTITUTION_EXERCISES,
    GYM_ASSESSMENT_EXERCISES
  );
  assert(
    catalogAudit.unmappedSingleExercises.length === 0 && catalogAudit.flaggedSupersets.length === 0,
    `Catalog capability coverage remains exact (0 unmapped, 0 flaggedSupersets)`
  );
}

// ============================================================================
// 5. PROFILE SWITCH VIA StorageService PRESERVES HISTORY & RECALIBRATES DURATION
// ============================================================================
{
  localStorage.clear();
  const baseUser: UserProfile = {
    ...buildUser('full_gym', '30_45_min', 'split_ppl'),
    id: 'switch-user-1',
    streakDays: 7,
    appliedProgramEquipmentOverride: {
      ...buildEquipmentAssessment('full_gym', '30_45_min', 'split_ppl'),
    },
    completedWorkouts: {
      '2026-10-13_day_1': {
        programId: 'split_ppl',
        dayNumber: 1,
        completedExercises: ['ex-1'],
        durationMinutes: 35,
        completedDate: '2026-10-13',
        completedAt: '2026-10-13T10:00:00.000Z',
      },
    },
    exercisePerformanceLogs: {
      barbell_bench_press: [
        {
          id: 'log-1',
          userId: 'switch-user-1',
          exerciseId: 'ppl-d1-1',
          exerciseName: 'Barbell Bench Press',
          date: '2026-10-13',
          recordedAt: '2026-10-13T09:00:00.000Z',
          setsCompleted: 4,
          repsCompleted: 10,
          weightKg: 80,
          rpeRating: 4,
          formQuality: 'good',
          isValidated: true,
        },
      ],
    },
  };

  StorageService.saveCurrentUser(baseUser);

  const beforeProgram = adaptProgramToUser(getProgramById('split_ppl')!, StorageService.getCurrentUser()!).adaptedProgram;
  const beforeDay1Est = beforeProgram.schedule.find((d) => d.dayNumber === 1)?.estimatedMinutes ?? 0;

  const updated = StorageService.updateBasicProfile({
    preferredDuration: '45_60_min',
  });

  const reloadedUser = StorageService.getCurrentUser()!;
  const afterProgram = adaptProgramToUser(getProgramById(reloadedUser.activeProgramId!)!, reloadedUser).adaptedProgram;
  const afterDay1Est = afterProgram.schedule.find((d) => d.dayNumber === 1)?.estimatedMinutes ?? 0;

  assert(
    Boolean(updated) &&
      updated?.assessment?.preferredDuration === '45_60_min' &&
      updated?.appliedProgramEquipmentOverride?.preferredDuration === '45_60_min',
    'updateBasicProfile persists preferredDuration change to both assessment and appliedProgramEquipmentOverride'
  );
  assert(
    afterDay1Est > beforeDay1Est && afterDay1Est >= 45 && afterDay1Est <= 60,
    `Recalibrated active program increases Day 1 estimated duration (${beforeDay1Est}m -> ${afterDay1Est}m)`
  );
  assert(
    reloadedUser.streakDays === 7 &&
      Boolean(reloadedUser.completedWorkouts['2026-10-13_day_1']) &&
      Object.keys(reloadedUser.exercisePerformanceLogs || {}).length === 1,
    'Switching duration preserves streakDays, completedWorkouts, and exercisePerformanceLogs'
  );
}

console.log(`\nSUMMARY: ${passedTests}/${totalTests} duration & deduplication tests passed.`);
if (passedTests !== totalTests) {
  process.exit(1);
}
