import assert from 'node:assert/strict';
import {
  ALL_CAPABILITY_EXERCISES,
  BODYWEIGHT_CAPABILITY_EXERCISES,
  CAPABILITY_BY_ID,
  DUMBBELL_CAPABILITY_EXERCISES,
  GYM_MACHINE_CAPABILITY_EXERCISES,
  MAIN_WORKOUT_CAPABILITY_EXERCISES,
  WARMUP_MOBILITY_BY_ID,
  WARMUP_MOBILITY_CAPABILITY_EXERCISES,
  getAvailableCapabilities,
} from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import {
  SUBSTITUTION_EXERCISES,
  adaptProgramToUser,
  findBestAlternativeExercise,
  getAlternativeExercises,
  isWarmupOrMobilityExercise,
} from './programEngine';
import {
  auditCatalogCapabilityCoverage,
  getProgressiveOverloadCatalog,
  hasForbiddenOutOfCatalogKeyword,
  isOfficialCapabilityExerciseId,
  resolveCapabilityMapping,
  resolveWarmupMobilityMapping,
  validateOfficialCatalogExercise,
  validateProgramCatalogCompliance,
} from './capabilitySyncService';
import { WARMUP_EXERCISE_LIBRARY, WARMUP_MOBILITY_REGISTRY } from './warmupEngine';
import { AvailableEquipment, UserProfile, WorkoutDuration } from '../types';

console.log('=== SINGLE SOURCE OF TRUTH (65 EXERCISES) REGISTRY AUDIT TEST SUITE ===');

const KEPT_MAIN_ID = 'sliding_hamstring_curl';

const DEPRECATED_NON_65_IDS = [
  'side_lying_clamshell',
  'standing_high_knees',
  'dead_bug',
  'prone_cobra',
  'prone_ytw_raise',
  'wall_angels',
  'cat_cow_flow',
  'thoracic_thread_needle',
  'wall_chest_stretch',
  'hip_flexor_stretch',
  'pigeon_figure4_stretch',
  'assisted_deep_squat_hold',
  'chin_tucks',
  'seated_torso_twist',
  'child_to_cobra_flow',
  'diamond_push_up',
  'bulgarian_split_squat',
  'kettlebell_swing',
] as const;

// 1. Strict 65-Exercise Single Source of Truth Verification (22 BW + 15 DB + 28 Gym/Machine)
assert.equal(ALL_CAPABILITY_EXERCISES.length, 65, 'Official catalog must hold exactly 65 canonical exercises');
assert.equal(BODYWEIGHT_CAPABILITY_EXERCISES.length, 22, 'Bodyweight category must have 22 exercises');
assert.equal(DUMBBELL_CAPABILITY_EXERCISES.length, 15, 'Dumbbell category must have 15 exercises');
assert.equal(GYM_MACHINE_CAPABILITY_EXERCISES.length, 28, 'Gym/Machine category must have 28 exercises');
assert.equal(
  MAIN_WORKOUT_CAPABILITY_EXERCISES.length,
  ALL_CAPABILITY_EXERCISES.length,
  'MAIN_WORKOUT_CAPABILITY_EXERCISES aliases ALL_CAPABILITY_EXERCISES cleanly'
);
assert.equal(WARMUP_MOBILITY_CAPABILITY_EXERCISES.length, 0, 'Separated WARMUP_MOBILITY_CAPABILITY_EXERCISES must be empty (0)');
assert.equal(Object.keys(WARMUP_MOBILITY_BY_ID).length, 0, 'WARMUP_MOBILITY_BY_ID must be empty');
assert.equal(WARMUP_MOBILITY_REGISTRY.separatedCapabilities.length, 0);

assert.ok(CAPABILITY_BY_ID[KEPT_MAIN_ID], 'sliding_hamstring_curl must remain in the 65-exercise official registry');
assert.equal(CAPABILITY_BY_ID[KEPT_MAIN_ID].registryGroup, 'main_workout');
assert.ok(!isWarmupOrMobilityExercise({ id: KEPT_MAIN_ID, name: CAPABILITY_BY_ID[KEPT_MAIN_ID].name }));

// All warm-up exercises must point strictly to official 65 capabilityExerciseIds
const warmupEntries = Object.values(WARMUP_EXERCISE_LIBRARY);
assert.ok(warmupEntries.length > 0, 'Warmup library must contain exercises backed by the 65 official catalog');
for (const w of warmupEntries) {
  assert.ok(
    w.capabilityExerciseId && CAPABILITY_BY_ID[w.capabilityExerciseId],
    `Warmup item "${w.name}" (${w.id}) must map strictly to an official 65 capabilityExerciseId (got ${w.capabilityExerciseId})`
  );
  assert.ok(
    !hasForbiddenOutOfCatalogKeyword(w.name),
    `Warmup item "${w.name}" must not contain forbidden out-of-catalog keywords`
  );
}

// All deprecated/non-65 IDs must be rejected everywhere
for (const nonOfficialId of DEPRECATED_NON_65_IDS) {
  assert.ok(!CAPABILITY_BY_ID[nonOfficialId], `Non-65 exercise ${nonOfficialId} must not exist in CAPABILITY_BY_ID`);
  assert.ok(!WARMUP_MOBILITY_BY_ID[nonOfficialId], `Non-65 exercise ${nonOfficialId} must not exist in WARMUP_MOBILITY_BY_ID`);
  assert.ok(!isOfficialCapabilityExerciseId(nonOfficialId), `${nonOfficialId} must fail isOfficialCapabilityExerciseId`);
  assert.equal(resolveCapabilityMapping({ exerciseId: nonOfficialId }), null);
  assert.equal(resolveWarmupMobilityMapping({ exerciseId: nonOfficialId }), null);
}

// Validator rejects fake/out-of-catalog exercises cleanly
for (const fake of [
  { id: 'fake-diamond', name: 'Diamond Push-Up' },
  { id: 'fake-catcow', name: 'Cat-Cow Flow' },
  { id: 'fake-bulgarian', name: 'Bulgarian Split Squat' },
]) {
  const res = validateOfficialCatalogExercise(fake);
  assert.equal(res.valid, false, `Validator must reject out-of-catalog "${fake.name}"`);
}

// 2. getAvailableCapabilities & Progressive Overload Catalog strictly inside 65
for (const eq of ['bodyweight_only', 'home_dumbbells', 'full_gym', 'resistance_bands'] as AvailableEquipment[]) {
  const avail = getAvailableCapabilities(eq);
  const availIds = new Set(avail.map((c) => c.id));
  assert.ok(availIds.has(KEPT_MAIN_ID), `sliding_hamstring_curl must remain available for ${eq}`);
  for (const excludedId of DEPRECATED_NON_65_IDS) {
    assert.ok(!availIds.has(excludedId), `${excludedId} must NEVER appear in getAvailableCapabilities(${eq})`);
  }
}

const dummyUser = (equipment: AvailableEquipment, duration: WorkoutDuration = '30_45_min'): UserProfile => ({
  id: `audit-${equipment}-${duration}`,
  name: 'Audit User',
  email: 'audit@startset.app',
  createdAt: '2026-11-01T00:00:00.000Z',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-11-26',
  streakDays: 0,
  lastActiveDate: '2026-11-26',
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    trainingExperience: '1_to_2y',
    daysPerWeek: 4,
    preferredDuration: duration,
    equipment,
    hasDumbbells: equipment === 'home_dumbbells' || equipment === 'full_gym',
    hasBench: equipment === 'full_gym',
    hasBarbell: equipment === 'full_gym',
    hasPullUpBarAccess: equipment === 'full_gym',
    complaints: [],
    hasNoComplaints: true,
    physicalLimitation: 'none',
    isCompleted: true,
  },
});

for (const prog of WORKOUT_PROGRAMS) {
  const poCatalog = getProgressiveOverloadCatalog(dummyUser('bodyweight_only'), prog);
  assert.equal(poCatalog.length, 65, `PO catalog for ${prog.id} must be locked to exactly 65 official movements`);
  const poIds = new Set(poCatalog.map((item) => item.id));
  for (const excludedId of DEPRECATED_NON_65_IDS) {
    assert.ok(!poIds.has(excludedId), `${excludedId} must NEVER enter Progressive Overload Catalog for ${prog.id}`);
  }
  for (const item of poCatalog) {
    assert.ok(
      CAPABILITY_BY_ID[item.id] && !item.isSupersetOrCustom,
      `PO catalog item "${item.name}" (${item.id}) for ${prog.id} must strictly be one of the 65 official exercises`
    );
  }
}

// 3. Substitution Pools & Alternative Finders strictly stay inside the 65 catalog
for (const [pattern, list] of Object.entries(SUBSTITUTION_EXERCISES)) {
  for (const ex of list) {
    assert.ok(
      !isWarmupOrMobilityExercise(ex),
      `SUBSTITUTION_EXERCISES.${pattern} contains non-main drill: ${ex.id} (${ex.name})`
    );
    assert.ok(
      ex.capabilityExerciseId && CAPABILITY_BY_ID[ex.capabilityExerciseId],
      `SUBSTITUTION_EXERCISES.${pattern} item ${ex.id} (${ex.name}) must map to an official 65 capabilityExerciseId`
    );
    assert.ok(
      !hasForbiddenOutOfCatalogKeyword(ex.name),
      `SUBSTITUTION_EXERCISES.${pattern} item "${ex.name}" contains forbidden non-65 keyword`
    );
  }
}

const coreSample = SUBSTITUTION_EXERCISES.core[0];
const bwUser = dummyUser('bodyweight_only');
const alts = getAlternativeExercises(coreSample, bwUser);
assert.ok(
  alts.length > 0 && alts.every((a) => !isWarmupOrMobilityExercise(a) && Boolean(a.capabilityExerciseId && CAPABILITY_BY_ID[a.capabilityExerciseId])),
  'getAlternativeExercises returns only official 65 exercises'
);
const bestAlt = findBestAlternativeExercise(coreSample, ['bodyweight', 'mat'], ['punggung_bawah'], new Set());
assert.ok(
  bestAlt && !isWarmupOrMobilityExercise(bestAlt) && Boolean(bestAlt.capabilityExerciseId && CAPABILITY_BY_ID[bestAlt.capabilityExerciseId]),
  'findBestAlternativeExercise returns only official 65 exercises'
);

// 4. ALL 8 Workout Programs (raw + adapted across all equipment & durations) contain ZERO out-of-catalog exercises
for (const prog of WORKOUT_PROGRAMS) {
  for (const day of prog.schedule) {
    if (day.isRestDay) continue;
    for (const ex of day.exercises) {
      assert.ok(
        ex.capabilityExerciseId && CAPABILITY_BY_ID[ex.capabilityExerciseId],
        `Raw template ${prog.id} day ${day.dayNumber} must only use official 65 exercises: ${ex.id} (${ex.name}, cap=${ex.capabilityExerciseId})`
      );
      assert.ok(
        !hasForbiddenOutOfCatalogKeyword(ex.name),
        `Raw template ${prog.id} ${ex.id} name has forbidden non-65 keyword: ${ex.name}`
      );
      const cueStrings = [ex.lowImpactAlternative, ex.easierVariation, ex.harderVariation]
        .filter(Boolean)
        .join(' | ');
      assert.ok(
        !hasForbiddenOutOfCatalogKeyword(cueStrings),
        `Template ${prog.id} ${ex.id} variation/cue references non-65 drill: ${cueStrings}`
      );
    }
  }

  for (const eq of ['bodyweight_only', 'home_dumbbells', 'full_gym', 'resistance_bands'] as AvailableEquipment[]) {
    for (const dur of ['20_30_min', '30_45_min', '45_60_min'] as WorkoutDuration[]) {
      const user = dummyUser(eq, dur);
      const { adaptedProgram } = adaptProgramToUser(prog, user);
      const compliance = validateProgramCatalogCompliance(adaptedProgram);
      assert.equal(
        compliance.valid,
        true,
        `Adapted ${prog.id} (${eq}, ${dur}) failed 65-catalog compliance: ${JSON.stringify(compliance.violations)}`
      );
      for (const day of adaptedProgram.schedule) {
        if (day.isRestDay) continue;
        for (const w of day.warmupRoutine || []) {
          assert.ok(
            w.capabilityExerciseId && CAPABILITY_BY_ID[w.capabilityExerciseId],
            `Warmup "${w.name}" on ${prog.id} (${eq}, ${dur}) day ${day.dayNumber} must link to official 65 capability`
          );
        }
        for (const ex of day.exercises) {
          assert.ok(
            ex.capabilityExerciseId && CAPABILITY_BY_ID[ex.capabilityExerciseId],
            `Adapted ${prog.id} (${eq}, ${dur}) day ${day.dayNumber} leaked non-65 exercise: ${ex.id} (${ex.name})`
          );
        }
      }
    }
  }
}

// Injury-complaint substitution sweep never leaks non-65 exercises
{
  const injuredUser = dummyUser('bodyweight_only', '45_60_min');
  injuredUser.assessment!.hasNoComplaints = false;
  injuredUser.assessment!.complaints = [
    {
      location: 'punggung_bawah',
      complaintType: 'nyeri',
      severityLevel: 'sedang',
      side: 'tengah',
      recoveryStatus: 'aktif',
    },
    {
      location: 'bahu',
      complaintType: 'kaku_terbatas',
      severityLevel: 'ringan',
      side: 'kedua_sisi',
      recoveryStatus: 'aktif',
    },
  ];
  for (const prog of WORKOUT_PROGRAMS) {
    const { adaptedProgram } = adaptProgramToUser(prog, injuredUser);
    const compliance = validateProgramCatalogCompliance(adaptedProgram);
    assert.equal(
      compliance.valid,
      true,
      `Injured bodyweight user on ${prog.id} leaked out-of-catalog drill: ${JSON.stringify(compliance.violations)}`
    );
  }
}

// 5. Catalog coverage audit passes with 0 unmapped exercises & 0 supersets
const audit = auditCatalogCapabilityCoverage(
  WORKOUT_PROGRAMS,
  SUBSTITUTION_EXERCISES,
  GYM_ASSESSMENT_EXERCISES
);
assert.equal(audit.unmappedSingleExercises.length, 0, 'Catalog audit must have 0 unmapped single exercises');
assert.equal(audit.flaggedSupersets.length, 0, 'Catalog audit must have 0 flagged supersets');

console.log('✅ PASS: Strict Single Source of Truth (65 official exercises, 0 out-of-catalog movements) verified across all registries, programs, warmups, substitutions, and PO catalog');
