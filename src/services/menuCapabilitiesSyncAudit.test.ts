import assert from 'node:assert/strict';
import {
  ALL_CAPABILITY_EXERCISES,
  CAPABILITY_BY_ID,
  WARMUP_MOBILITY_CAPABILITY_EXERCISES,
} from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { resolveRegisteredExerciseImageId } from '../data/exerciseImageRegistry';
import {
  adaptProgramToUser,
  getAlternativeExercises,
  SUBSTITUTION_EXERCISES,
} from './programEngine';
import {
  buildVisibleCapabilitiesForProfileView,
  findCapabilityBodyweightRecord,
  getEffectiveCapabilities,
} from './capabilitySyncService';
import {
  AvailableEquipment,
  BodyComplaintLocation,
  UserAssessment,
  UserEquipmentInventory,
  UserProfile,
  WorkoutDuration,
} from '../types';

console.log('=== COMPREHENSIVE LIVE MENU <-> KAPABILITAS SYNC AUDIT TEST ===');

// Whitelisted single-exercise descriptors that intentionally contain " / "
// (they describe grip, equipment handle, stance, or posture cue for ONE movement).
const ALLOWED_SINGLE_MOVEMENT_SLASH_PATTERNS = [
  'di lantai / matras',
  'di matras / lantai',
  'pin/plat',
  'v-bar / wide grip',
  'rope / straight bar',
  'pec deck / machine chest fly',
  'reverse pec deck / machine rear delt fly',
  'skull crusher / lying ez-bar triceps extension',
  'pigeon pose / figure-4 stretch',
  'overhand / underhand grip',
  'straight bar / supinasi',
  'di lantai / duduk',
  'tanpa beban / ramah bahu',
  'kusen / palang rendah',
  'kaki terangkat di balok / elevasi',
  'tanpa melangkah / ramah lutut',
  'assisted / full pistol squat',
];

function isTrueDualHybridName(name: string): boolean {
  const low = name.toLowerCase();
  if (/\batau\b/.test(low)) return true;
  if (!low.includes('/')) return false;
  let stripped = low;
  for (const allowed of ALLOWED_SINGLE_MOVEMENT_SLASH_PATTERNS) {
    stripped = stripped.split(allowed).join(' ');
  }
  return stripped.includes('/');
}

function makeInventory(mode: 'full_gym' | 'full_gym_partial' | 'home_db_bench' | 'home_db_no_bench' | 'bw' | 'bands'): UserEquipmentInventory {
  const base: UserEquipmentInventory = {
    environment: mode === 'full_gym' || mode === 'full_gym_partial' ? 'gym' : 'home',
    dumbbells: {
      hasDumbbells: mode !== 'bw' && mode !== 'bands',
      quantityMode: 'pair',
      dumbbellType: 'adjustable',
      adjustableMinWeightKg: 2,
      adjustableMaxWeightKg: 24,
      adjustableStepKg: 2,
      minWeightKg: 2,
      maxWeightKg: 24,
      weightStepKg: 2,
    },
    bench: {
      hasBench: mode === 'full_gym' || mode === 'full_gym_partial' || mode === 'home_db_bench',
      benchType: 'adjustable_incline',
    },
    pullUpBar: {
      hasPullUpBar: mode === 'full_gym',
    },
    barbell: {
      hasBarbell: mode === 'full_gym',
      barWeightKg: 20,
      maxTotalWeightKg: 140,
    },
    resistanceBands: {
      hasResistanceBands: mode === 'bands',
      levels: mode === 'bands' ? ['medium'] : [],
    },
    hasCableMachine: mode === 'full_gym',
    hasGymMachine: mode === 'full_gym',
    hasMat: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  return base;
}

function buildTestUser(params: {
  id: string;
  equipment: AvailableEquipment;
  invMode: 'full_gym' | 'full_gym_partial' | 'home_db_bench' | 'home_db_no_bench' | 'bw' | 'bands';
  duration: WorkoutDuration;
  week: 1 | 2 | 3 | 4;
  complaint?: BodyComplaintLocation;
  appliedOverride?: UserAssessment;
}): UserProfile {
  const inv = makeInventory(params.invMode);
  const specific: any[] = ['bodyweight'];
  if (inv.dumbbells.hasDumbbells) specific.push('dumbbells');
  if (inv.bench.hasBench) specific.push('bench');
  if (inv.pullUpBar.hasPullUpBar) specific.push('pull_up_bar');
  if (inv.barbell.hasBarbell) specific.push('barbell');
  if (inv.hasCableMachine) specific.push('cable_machine');
  if (inv.hasGymMachine) specific.push('gym_machine');
  if (inv.resistanceBands?.hasResistanceBands) specific.push('resistance_bands');

  return {
    id: params.id,
    name: 'Audit Test User',
    email: 'audit-sync@startset.app',
    createdAt: '2026-11-01T00:00:00.000Z',
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-12-01',
    streakDays: 0,
    lastActiveDate: '2026-12-01',
    currentProgramWeek: params.week,
    equipmentInventory: inv,
    appliedProgramEquipmentOverride: params.appliedOverride,
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      trainingExperience: '1_to_2y',
      daysPerWeek: 4,
      preferredDuration: params.duration,
      equipment: params.equipment,
      specificEquipment: specific,
      hasDumbbells: inv.dumbbells.hasDumbbells,
      hasBench: inv.bench.hasBench,
      hasBarbell: inv.barbell.hasBarbell,
      hasPullUpBarAccess: inv.pullUpBar.hasPullUpBar,
      hasNoComplaints: !params.complaint,
      complaints: params.complaint
        ? [
            {
              location: params.complaint,
              complaintType: 'nyeri',
              severityLevel: 'sedang',
              side: 'kedua_sisi',
              recoveryStatus: 'aktif',
            },
          ]
        : [],
      physicalLimitation: 'none',
      isCompleted: true,
    },
  };
}

// 1. Canonical Catalog Size Guardrails
assert.equal(ALL_CAPABILITY_EXERCISES.length, 65, 'Main capability registry must remain 65');
assert.equal(WARMUP_MOBILITY_CAPABILITY_EXERCISES.length, 0, 'Warmup & mobility separated registry must be empty (0) under 65 Single Source of Truth');

// 2. Regression checks for previously observed disambiguation bugs
{
  const bwUser = buildTestUser({
    id: 'reg-bw',
    equipment: 'bodyweight_only',
    invMode: 'bw',
    duration: '30_45_min',
    week: 1,
  });
  const dbUser = buildTestUser({
    id: 'reg-db',
    equipment: 'home_dumbbells',
    invMode: 'home_db_no_bench',
    duration: '30_45_min',
    week: 1,
  });

  const fbProg = WORKOUT_PROGRAMS.find((p) => p.id === 'metabolic_fat_burn')!;
  assert.ok(fbProg, 'metabolic_fat_burn program must exist');
  const beginnerBwUser: UserProfile = {
    ...bwUser,
    assessment: {
      ...bwUser.assessment!,
      level: 'beginner',
      trainingExperience: 'beginner_under_6m',
    },
  };
  const fbBwBeg = adaptProgramToUser(fbProg, beginnerBwUser).adaptedProgram;
  const fbBwInt = adaptProgramToUser(fbProg, bwUser).adaptedProgram;
  const fbDb = adaptProgramToUser(fbProg, dbUser).adaptedProgram;
  const slot0BwBeg = fbBwBeg.schedule[0].exercises[0];
  const slot0BwInt = fbBwInt.schedule[0].exercises[0];
  const slot0Db = fbDb.schedule[0].exercises[0];
  assert.ok(slot0BwBeg && Boolean(slot0BwBeg.capabilityExerciseId) && !isTrueDualHybridName(slot0BwBeg.name), `fb-1-1 beginner BW resolved cleanly: ${slot0BwBeg?.name}`);
  assert.ok(slot0BwInt && Boolean(slot0BwInt.capabilityExerciseId) && !isTrueDualHybridName(slot0BwInt.name), `fb-1-1 intermediate BW resolved cleanly: ${slot0BwInt?.name}`);
  assert.ok(slot0Db && slot0Db.capabilityExerciseId === 'dumbbell_goblet_squat' && !isTrueDualHybridName(slot0Db.name), `fb-1-1 DB resolved cleanly: ${slot0Db?.name}`);

  // Posture program pos-5-3 now maps strictly to official 65 capability bodyweight_squat
  const posProg = WORKOUT_PROGRAMS.find((p) => p.id === 'posture_desk_relief')!;
  const posBw = adaptProgramToUser(posProg, bwUser).adaptedProgram;
  const pos53 = posBw.schedule.flatMap((d) => d.exercises).find((e) => e.id === 'pos-5-3');
  assert.equal(pos53?.capabilityExerciseId, 'bodyweight_squat', 'pos-5-3 maps strictly to official 65 capability bodyweight_squat');

  // Floor Tricep Dips should remain bodyweight_dips even in dumbbell user (not misrouted to sub-db-floor-fly)
  const sampleFloorDips = {
    id: 'test-dips',
    name: 'Floor Tricep Dips',
    targetMuscle: 'Trisep',
    sets: 3,
    reps: '12',
    restSeconds: 60,
    movementPattern: 'vertical_push' as const,
    equipment: 'Tanpa Alat',
    coachingCue: 'Jaga siku tetap dekat dengan tubuh.',
  };
  const alts = getAlternativeExercises(sampleFloorDips, bwUser);
  assert.ok(alts.every((a) => !isTrueDualHybridName(a.name)), 'getAlternativeExercises produces zero true dual hybrids');
}

// 3. Exhaustive Live Matrix Audit across all 8 programs, Weeks 1-4, 6 equipment profiles, 3 durations, 8 complaints + overrides
const matrixProfiles: Array<{
  equipment: AvailableEquipment;
  invMode: 'full_gym' | 'full_gym_partial' | 'home_db_bench' | 'home_db_no_bench' | 'bw' | 'bands';
}> = [
  { equipment: 'full_gym', invMode: 'full_gym' },
  { equipment: 'full_gym', invMode: 'full_gym_partial' },
  { equipment: 'home_dumbbells', invMode: 'home_db_bench' },
  { equipment: 'home_dumbbells', invMode: 'home_db_no_bench' },
  { equipment: 'bodyweight_only', invMode: 'bw' },
  { equipment: 'resistance_bands', invMode: 'bands' },
];

const durations: WorkoutDuration[] = ['20_30_min', '30_45_min', '45_60_min'];
const weeks: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];
const complaints: Array<BodyComplaintLocation | undefined> = [
  undefined,
  'bahu',
  'siku',
  'pergelangan_tangan',
  'lutut',
  'punggung_bawah',
  'punggung_atas',
  'leher',
  'pinggul',
  'pergelangan_kaki',
];

let totalExercisesChecked = 0;

for (const prog of WORKOUT_PROGRAMS) {
  const isRehabProg = prog.id === 'joint_safe_wellness' || prog.id === 'posture_desk_relief';
  for (const prof of matrixProfiles) {
    for (const dur of durations) {
      for (const week of weeks) {
        const user = buildTestUser({
          id: `m-${prog.id}-${prof.invMode}-${dur}-w${week}`,
          equipment: prof.equipment,
          invMode: prof.invMode,
          duration: dur,
          week,
        });
        const { adaptedProgram } = adaptProgramToUser(prog, user);
        const eff = getEffectiveCapabilities(user);
        const defaultVis = buildVisibleCapabilitiesForProfileView({
          user,
          activeProgram: adaptedProgram,
          effectiveCapabilities: eff,
          filterMyEquipmentOnly: true,
          activeTab: 'all',
          statusFilter: 'all',
          searchQuery: '',
        });
        const visibleCapIds = new Set(defaultVis.filteredExercises.map((e) => e.id));

        for (const day of adaptedProgram.schedule) {
          if (day.isRestDay) continue;
          for (const ex of day.exercises) {
            totalExercisesChecked++;
            const capId = ex.capabilityExerciseId;
            assert.ok(capId, `Missing capabilityExerciseId on ${prog.id} ${prof.invMode} W${week} D${day.dayNumber}: ${ex.id} (${ex.name})`);

            const def = CAPABILITY_BY_ID[capId];
            assert.ok(def, `Invalid capabilityExerciseId "${capId}" on ${prog.id} (${ex.name})`);

            assert.ok(
              !isTrueDualHybridName(ex.name),
              `True dual-movement hybrid leaked into Menu Latihan: "${ex.name}" (${prog.id} ${prof.invMode} W${week})`
            );

            assert.ok(
              visibleCapIds.has(capId),
              `Exercise "${ex.name}" (${capId}) hidden under default "Filter sesuai alat saya" in Profile & Capabilities (${prog.id} ${prof.invMode} W${week})`
            );

            const searchVis = buildVisibleCapabilitiesForProfileView({
              user,
              activeProgram: adaptedProgram,
              effectiveCapabilities: eff,
              filterMyEquipmentOnly: true,
              activeTab: 'all',
              statusFilter: 'all',
              searchQuery: ex.name,
            });
            assert.ok(
              searchVis.filteredExercises.some((item) => item.id === capId),
              `Searching exact Menu Latihan name "${ex.name}" failed to match capability "${capId}" (${prog.id})`
            );

            const menuImgId = resolveRegisteredExerciseImageId({
              exerciseId: ex.id,
              exerciseName: ex.name,
              equipment: ex.equipment,
              capabilityExerciseId: capId,
            });
            const capImgId = resolveRegisteredExerciseImageId({
              exerciseId: def.id,
              exerciseName: def.name,
              equipment: def.equipmentLabel,
              capabilityExerciseId: def.id,
            });
            if (menuImgId !== null) {
              assert.equal(
                menuImgId,
                capImgId,
                `Illustration parity mismatch between Menu "${ex.name}" (${menuImgId}) and Kapabilitas "${def.name}" (${capImgId})`
              );
            }
          }
        }
      }
    }

    // Joint complaint sweep (representative week 2, 45_60_min across all 8 complaints)
    for (const comp of complaints) {
      if (!comp) continue;
      const compUser = buildTestUser({
        id: `c-${prog.id}-${prof.invMode}-${comp}`,
        equipment: prof.equipment,
        invMode: prof.invMode,
        duration: '45_60_min',
        week: 2,
        complaint: comp,
      });
      const { adaptedProgram } = adaptProgramToUser(prog, compUser);
      const eff = getEffectiveCapabilities(compUser);
      const defaultVis = buildVisibleCapabilitiesForProfileView({
        user: compUser,
        activeProgram: adaptedProgram,
        effectiveCapabilities: eff,
        filterMyEquipmentOnly: true,
        activeTab: 'all',
        statusFilter: 'all',
        searchQuery: '',
      });
      const visibleCapIds = new Set(defaultVis.filteredExercises.map((e) => e.id));

      for (const day of adaptedProgram.schedule) {
        if (day.isRestDay) continue;
        for (const ex of day.exercises) {
          totalExercisesChecked++;
          const capId = ex.capabilityExerciseId;
          assert.ok(capId && CAPABILITY_BY_ID[capId], `Complaint ${comp} invalid capId ${capId} (${ex.name})`);
          assert.ok(!isTrueDualHybridName(ex.name), `Complaint ${comp} leaked hybrid "${ex.name}"`);
          assert.ok(visibleCapIds.has(capId), `Complaint ${comp} exercise "${ex.name}" (${capId}) hidden in Kapabilitas`);
        }
      }
    }
  }
}

// 4. Equipment Override / Post-Edit Synchronization Check (mimics Dashboard effectiveWorkoutUser)
{
  const overrideAssessment: UserAssessment = {
    goal: 'muscle_building',
    level: 'intermediate',
    trainingExperience: '1_to_2y',
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    equipment: 'home_dumbbells',
    specificEquipment: ['bodyweight', 'dumbbells', 'bench'],
    hasDumbbells: true,
    hasBench: true,
    hasBarbell: false,
    hasPullUpBarAccess: false,
    hasNoComplaints: true,
    complaints: [],
    physicalLimitation: 'none',
    isCompleted: true,
  };
  // User profile edited to bodyweight_only while active schedule remains on home_dumbbells override
  const overrideUser = buildTestUser({
    id: 'override-check',
    equipment: 'bodyweight_only',
    invMode: 'bw',
    duration: '30_45_min',
    week: 1,
    appliedOverride: overrideAssessment,
  });
  const effectiveWorkoutUser: UserProfile = {
    ...overrideUser,
    assessment: overrideAssessment,
    equipmentInventory: undefined,
    equipmentUpdatedAt: undefined,
  };
  const hypProg = WORKOUT_PROGRAMS.find((p) => p.id === 'hypertrophy_builder')!;
  const { adaptedProgram } = adaptProgramToUser(hypProg, effectiveWorkoutUser);
  const eff = getEffectiveCapabilities(overrideUser);
  const vis = buildVisibleCapabilitiesForProfileView({
    user: overrideUser,
    activeProgram: adaptedProgram,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: true,
    activeTab: 'all',
    statusFilter: 'all',
    searchQuery: '',
  });
  const visIds = new Set(vis.filteredExercises.map((e) => e.id));
  for (const day of adaptedProgram.schedule) {
    if (day.isRestDay) continue;
    for (const ex of day.exercises) {
      totalExercisesChecked++;
      assert.ok(ex.capabilityExerciseId && visIds.has(ex.capabilityExerciseId), `Override schedule exercise "${ex.name}" visible in Kapabilitas`);
    }
  }
}

// 5. Bodyweight Tab + Recorded State Parity Check (Single Source of Truth 65)
{
  const rehabUser = buildTestUser({
    id: 'rehab-record-check',
    equipment: 'bodyweight_only',
    invMode: 'bw',
    duration: '30_45_min',
    week: 1,
  });
  rehabUser.latestFitnessAssessment = {
    id: 'fa-rehab-1',
    date: '2026-12-01',
    entryType: 'manual_entry',
    tests: [
      {
        id: 'glute_bridge',
        capabilityExerciseId: 'glute_bridge',
        name: 'Glute Bridge',
        category: 'lower_body',
        reps: 15,
        status: 'completed',
        measuredDate: '2026-12-01',
        source: 'manual_capability',
      },
    ],
  };
  const eff = getEffectiveCapabilities(rehabUser);
  const foundBridge = findCapabilityBodyweightRecord(rehabUser, eff, 'glute_bridge');
  assert.equal(foundBridge?.record.reps, 15, 'findCapabilityBodyweightRecord finds saved official 65 capability test');

  const tabVis = buildVisibleCapabilitiesForProfileView({
    user: rehabUser,
    activeProgram: null,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: true,
    activeTab: 'bodyweight',
    statusFilter: 'recorded',
    searchQuery: 'Glute Bridge',
  });
  assert.equal(tabVis.filteredExercises.length, 1);
  assert.equal(tabVis.filteredExercises[0].id, 'glute_bridge');
}

// 6. All getAlternativeExercises across SUBSTITUTION_EXERCISES never return true dual hybrids
for (const eq of ['bodyweight_only', 'home_dumbbells', 'full_gym', 'resistance_bands'] as AvailableEquipment[]) {
  const user = buildTestUser({
    id: `alt-${eq}`,
    equipment: eq,
    invMode: eq === 'full_gym' ? 'full_gym' : eq === 'home_dumbbells' ? 'home_db_bench' : eq === 'resistance_bands' ? 'bands' : 'bw',
    duration: '30_45_min',
    week: 2,
  });
  for (const list of Object.values(SUBSTITUTION_EXERCISES)) {
    for (const ex of list) {
      const alts = getAlternativeExercises(ex, user);
      for (const alt of alts) {
        assert.ok(!isTrueDualHybridName(alt.name), `getAlternativeExercises(${eq}) returned true hybrid: ${alt.name}`);
      }
    }
  }
}

console.log(`✅ PASS: Live Menu <-> Kapabilitas Sync Audit succeeded across ${totalExercisesChecked} generated exercise slots (0 unmapped, 0 hidden, 0 search misses, 0 image mismatches, 0 dual hybrids).`);
