import assert from 'node:assert/strict';
import {
  getAvailableCapabilities,
  ALL_CAPABILITY_EXERCISES,
  CAPABILITY_BY_ID,
} from '../data/capabilitiesRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { resolveRegisteredExerciseImageId } from '../data/exerciseImageRegistry';
import { extractEquipmentInventoryFromProfile } from './equipmentAdaptationService';
import {
  adaptProgramToUser,
  getAlternativeExercises,
  getProgramById,
  getUserEquippedTools,
  isExerciseEquipmentSatisfied,
  scoreAlternativeCandidate,
  SUBSTITUTION_EXERCISES,
} from './programEngine';
import type { BodyComplaintLocation, Exercise, PhysicalComplaintItem, UserAssessment, UserProfile } from '../types';

function makeComplaint(location: BodyComplaintLocation): PhysicalComplaintItem {
  return {
    location,
    complaintType: 'nyeri',
    severityLevel: 'sedang',
    side: 'kedua_sisi',
    recoveryStatus: 'aktif',
  };
}

function makeUser(
  equipment: UserAssessment['equipment'],
  overrides: Partial<UserAssessment> = {},
  userOverrides: Partial<UserProfile> = {}
): UserProfile {
  return {
    id: `test-${equipment}`,
    name: 'Test User',
    email: 'test@startset.app',
    role: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    assessment: {
      goal: 'muscle_building',
      equipment,
      experience: '1_to_2y',
      preferredDuration: '45_60_min',
      trainingDaysPerWeek: 4,
      hasDumbbells: equipment === 'home_dumbbells' || equipment === 'full_gym',
      hasBench: false,
      hasBarbell: false,
      hasPullUpBarAccess: false,
      complaints: [],
      ...overrides,
    },
    ...userOverrides,
  } as UserProfile;
}

const GYM_ONLY_KEYWORDS = [
  'machine',
  'mesin',
  'cable',
  'kabel',
  'pec deck',
  'leg press',
  'leg extension',
  'seated leg curl',
  'lat pulldown',
  'smith',
  'preacher',
  'barbell',
  'skull crusher',
];

const FLOOR_WALL_BODYWEIGHT_FOR_GYM_BLACKLIST = [
  'wall overhead',
  'wall push-up',
  'pike push-up',
  'diamond push-up',
  'doorway row',
  'sliding leg curl',
  'reverse lunges di lantai',
];

console.log('=== MACHINE-FIRST FULL GYM & REGRESSION TEST SUITE ===');

// 1. Registry & Equipment Resolution with ALL individual checkboxes FALSE
{
  const caps = getAvailableCapabilities('full_gym', {
    hasDumbbells: false,
    hasBench: false,
    hasBarbell: false,
    hasPullUpBarAccess: false,
  });
  assert.equal(caps.length, ALL_CAPABILITY_EXERCISES.length);
  assert.equal(caps.length, 65);

  const gymUncheckedUser = makeUser('full_gym', {
    hasDumbbells: false,
    hasBench: false,
    hasBarbell: false,
    hasPullUpBarAccess: false,
  });
  const tools = getUserEquippedTools(gymUncheckedUser.assessment, gymUncheckedUser);
  for (const req of [
    'gym_machine',
    'cable_machine',
    'barbell',
    'dumbbells',
    'bench',
    'pull_up_bar',
    'resistance_bands',
  ] as const) {
    assert.ok(tools.includes(req), `full_gym must include tool "${req}" even when checkboxes are false`);
  }
  assert.ok(!(tools as string[]).includes('kettlebell'), 'full_gym must NOT include retired kettlebell tool');

  const inv = extractEquipmentInventoryFromProfile(gymUncheckedUser);
  assert.equal(inv.environment, 'gym');
  assert.equal(inv.hasGymMachine, true);
  assert.equal(inv.hasCableMachine, true);
  assert.equal(inv.dumbbells.hasDumbbells, true);
  assert.equal(inv.barbell.hasBarbell, true);
  assert.equal(inv.bench.hasBench, true);
  assert.equal(inv.pullUpBar.hasPullUpBar, true);
  assert.equal(inv.resistanceBands.hasResistanceBands, true);
  console.log('✅ PASS: Full Gym grants all 65 main workout capabilities & full equipment tools even when checkboxes are unchecked');
}

// 2. Machine-First Ranking in scoreAlternativeCandidate & getAlternativeExercises
{
  const gymUser = makeUser('full_gym', {
    hasDumbbells: false,
    hasBench: false,
    hasBarbell: false,
    hasPullUpBarAccess: false,
  });
  const tools = getUserEquippedTools(gymUser.assessment, gymUser);

  const subMachineChest = SUBSTITUTION_EXERCISES.horizontal_push.find((e) => e.id === 'sub-machine-chest-press')!;
  const subBarbellChest = SUBSTITUTION_EXERCISES.horizontal_push.find((e) => e.id === 'sub-barbell-bench-press')!;
  const subDbChest = SUBSTITUTION_EXERCISES.horizontal_push.find((e) => e.id === 'sub-flat-db-bench-press')!;
  const dummyChest: Exercise = {
    ...subDbChest,
    id: 'dummy-chest',
    name: 'Standard Floor Push-Up',
    requiredEquipment: ['bodyweight'],
    equipment: 'Lantai',
  };
  assert.ok(
    scoreAlternativeCandidate(subMachineChest, dummyChest, tools) >
      scoreAlternativeCandidate(subBarbellChest, dummyChest, tools),
    'Machine Chest Press must rank above Barbell Bench Press for full_gym'
  );
  assert.ok(
    scoreAlternativeCandidate(subMachineChest, dummyChest, tools) >
      scoreAlternativeCandidate(subDbChest, dummyChest, tools),
    'Machine Chest Press must rank above Dumbbell Bench Press for full_gym'
  );

  const alts = getAlternativeExercises(dummyChest, gymUser);
  assert.ok(alts.length > 0);
  const topAlt = alts[0];
  assert.ok(
    topAlt.requiredEquipment?.some((r) => r === 'gym_machine' || r === 'cable_machine'),
    `Top alternative for horizontal_push in full_gym should be machine/cable, got: ${topAlt.name}`
  );
  console.log('✅ PASS: scoreAlternativeCandidate & getAlternativeExercises prioritize Machine/Cable for full_gym');
}

// 3. Full Gym across all 4 Splits (PPL, Upper/Lower, Body Part, Full Body) with unchecked boxes
{
  const gymUnchecked = makeUser('full_gym', {
    hasDumbbells: false,
    hasBench: false,
    hasBarbell: false,
    hasPullUpBarAccess: false,
    preferredDuration: '45_60_min',
  });

  // 3A. PPL
  const ppl = adaptProgramToUser(getProgramById('split_ppl')!, gymUnchecked).adaptedProgram;
  const pplTrain = ppl.schedule.filter((d) => !d.isRestDay);
  assert.ok(pplTrain[0].exercises.some((e) => e.name.includes('Machine Chest Press')));
  assert.ok(pplTrain[0].exercises.some((e) => e.name.includes('Shoulder Press Machine')));
  assert.ok(pplTrain[0].exercises.some((e) => e.name.includes('Cable Triceps Pushdown')));
  assert.ok(pplTrain[0].exercises.some((e) => e.name.includes('Overhead Cable Triceps Extension')));
  assert.ok(pplTrain[1].exercises.some((e) => e.name.includes('Lat Pulldown')));
  assert.ok(pplTrain[1].exercises.some((e) => e.name.includes('Seated Cable Row')));
  assert.ok(pplTrain[2].exercises.some((e) => e.name.includes('Leg Press')));
  assert.ok(pplTrain[2].exercises.some((e) => e.name.includes('Seated Leg Curl')));
  assert.ok(pplTrain[2].exercises.some((e) => e.name.includes('Smith Machine Squat')));
  assert.ok(pplTrain[2].exercises.some((e) => e.name.includes('Standing Calf Raise Machine')));
  // Pull B must NOT stack 3 horizontal rows or tack on a dumbbell row
  const pullB = pplTrain[4];
  const pullBRowCount = pullB.exercises.filter(
    (e) => e.name.toLowerCase().includes('row') && !e.name.toLowerCase().includes('rear delt')
  ).length;
  assert.ok(pullBRowCount <= 2, `Pull Day B should have <= 2 horizontal rows, got ${pullBRowCount}`);
  assert.ok(
    !pullB.exercises.some((e) => e.name.toLowerCase().includes('one-arm dumbbell row')),
    'Pull Day B should not tack One-Arm Dumbbell Row onto 2 machine/cable rows'
  );

  // 3B. Upper/Lower
  const ul = adaptProgramToUser(getProgramById('split_upper_lower')!, gymUnchecked).adaptedProgram;
  const ulTrain = ul.schedule.filter((d) => !d.isRestDay);
  const upperA = ulTrain[0];
  assert.ok(upperA.exercises.some((e) => e.name.includes('Machine Chest Press')));
  assert.ok(upperA.exercises.some((e) => e.name.includes('Seated Cable Row')));
  assert.ok(upperA.exercises.some((e) => e.name.includes('Shoulder Press Machine')));
  // Upper A must NOT duplicate triceps isolation via chest_triceps misdetection
  const upperATricepsCount = upperA.exercises.filter((e) => e.name.toLowerCase().includes('tricep')).length;
  assert.equal(upperATricepsCount, 1, `Upper Body A should have 1 triceps isolation, got ${upperATricepsCount}`);

  // 3C. Body Part (Muscle-Focus Days: Chest & Triceps, Back & Biceps, Shoulders & Core, Legs & Calves)
  const bp = adaptProgramToUser(getProgramById('split_body_part')!, gymUnchecked).adaptedProgram;
  const bpTrain = bp.schedule.filter((d) => !d.isRestDay);
  // Chest & Triceps
  assert.ok(bpTrain[0].exercises.some((e) => e.name.includes('Machine Chest Press')));
  assert.ok(bpTrain[0].exercises.some((e) => e.name.includes('Pec Deck')));
  assert.ok(bpTrain[0].exercises.some((e) => e.name.includes('Cable Triceps Pushdown')));
  assert.ok(bpTrain[0].exercises.some((e) => e.name.includes('Overhead Cable Triceps Extension')));
  // Back & Biceps
  assert.ok(bpTrain[1].exercises.some((e) => e.name.includes('Lat Pulldown')));
  assert.ok(bpTrain[1].exercises.some((e) => e.name.includes('Seated Cable Row')));
  assert.ok(bpTrain[1].exercises.some((e) => e.name.includes('Cable Biceps Curl')));
  // Shoulders & Core
  assert.ok(bpTrain[2].exercises.some((e) => e.name.includes('Shoulder Press Machine')));
  assert.ok(bpTrain[2].exercises.some((e) => e.name.includes('Cable Lateral Raise')));
  assert.ok(bpTrain[2].exercises.some((e) => e.name.includes('Reverse Pec Deck')));
  // Legs & Calves
  assert.ok(bpTrain[3].exercises.some((e) => e.name.includes('Leg Press')));
  assert.ok(bpTrain[3].exercises.some((e) => e.name.includes('Seated Leg Curl')));
  assert.ok(bpTrain[3].exercises.some((e) => e.name.includes('Seated Leg Extension')));
  assert.ok(bpTrain[3].exercises.some((e) => e.name.includes('Standing Calf Raise Machine')));

  // 3D. Full Body
  const fb = adaptProgramToUser(getProgramById('split_full_body')!, gymUnchecked).adaptedProgram;
  const fbTrain = fb.schedule.filter((d) => !d.isRestDay);
  // Full Body A & B must include Seated Leg Curl / Cable Lateral Raise rather than double-chest fly
  assert.ok(fbTrain[0].exercises.some((e) => e.name.includes('Leg Press')));
  assert.ok(fbTrain[0].exercises.some((e) => e.name.includes('Seated Leg Curl')));
  assert.ok(fbTrain[0].exercises.some((e) => e.name.includes('Cable Lateral Raise')));
  assert.ok(fbTrain[1].exercises.some((e) => e.name.includes('Seated Leg Curl')));
  assert.ok(fbTrain[1].exercises.some((e) => e.name.includes('Shoulder Press Machine')));
  assert.ok(fbTrain[1].exercises.some((e) => e.name.includes('Lat Pulldown')));
  assert.ok(fbTrain[1].exercises.some((e) => e.name.includes('Preacher Curl Machine')));

  // Verify NO wall/floor bodyweight blacklist items appear in ANY full_gym training day, and all weighted exercises have loads
  for (const [label, prog] of [
    ['PPL', ppl],
    ['UL', ul],
    ['BP', bp],
    ['FB', fb],
  ] as const) {
    for (const day of prog.schedule.filter((d) => !d.isRestDay)) {
      for (const ex of day.exercises) {
        const lower = ex.name.toLowerCase();
        for (const banned of FLOOR_WALL_BODYWEIGHT_FOR_GYM_BLACKLIST) {
          assert.ok(
            !lower.includes(banned),
            `${label} Day ${day.dayNumber} must NOT contain "${banned}", found: ${ex.name}`
          );
        }
        if (ex.exerciseCategory !== 'core' && !ex.requiredEquipment?.every((r) => r === 'bodyweight' || r === 'mat' || r === 'pull_up_bar')) {
          assert.ok(
            typeof ex.workingWeightKg === 'number' && ex.workingWeightKg > 0,
            `${label} Day ${day.dayNumber} exercise "${ex.name}" must have workingWeightKg > 0`
          );
        }
      }
    }
  }
  console.log('✅ PASS: All 4 splits (PPL, UL, Body Part, Full Body) deliver Machine-First gym sessions without floor/wall leakage');
}

// 4. Section 5 Flexibility Exceptions: Lateral Raise & Biceps Curl
{
  const gymUser = makeUser('full_gym');

  // Lateral Raise alternatives include BOTH Cable Lateral Raise & Dumbbell Lateral Raises
  const latSeed = SUBSTITUTION_EXERCISES.isolation.find((e) => e.id === 'sub-cable-lateral-raise')!;
  const latAlts = getAlternativeExercises(latSeed, gymUser);
  assert.ok(
    latAlts.some((e) => e.id === 'sub-db-lateral-raises'),
    'Dumbbell Lateral Raises must remain an available alternative for full_gym'
  );

  // Biceps Curl alternatives include Cable, Preacher, Hammer, Dumbbell, Barbell
  const gymTools = getUserEquippedTools(gymUser.assessment, gymUser);
  for (const id of ['sub-cable-bicep-curl', 'sub-preacher-curl-machine', 'sub-db-hammer-curls', 'sub-db-bicep-curl', 'sub-barbell-bicep-curl']) {
    const ex = SUBSTITUTION_EXERCISES.isolation.find((e) => e.id === id)!;
    assert.ok(ex && isExerciseEquipmentSatisfied(ex, gymTools), `Biceps Curl "${id}" must be satisfied for full_gym`);
  }
  const curlSeed = SUBSTITUTION_EXERCISES.isolation.find((e) => e.id === 'sub-cable-bicep-curl')!;
  const curlAlts = getAlternativeExercises(curlSeed, gymUser);
  assert.equal(curlAlts[0]?.id, 'sub-preacher-curl-machine', 'Preacher Curl Machine should rank #1 alternative to Cable Biceps Curl');
  assert.ok(
    curlAlts.every((e) => e.name.toLowerCase().includes('curl')),
    `All top-3 alternatives to Cable Biceps Curl must be curl variants, got: ${curlAlts.map((e) => e.name).join(', ')}`
  );

  // Never duplicate Lateral Raise in the same workout day
  for (const pid of ['split_ppl', 'split_upper_lower', 'split_body_part', 'split_full_body']) {
    const res = adaptProgramToUser(getProgramById(pid)!, gymUser).adaptedProgram;
    for (const day of res.schedule.filter((d) => !d.isRestDay)) {
      const latCount = day.exercises.filter((e) => e.name.toLowerCase().includes('lateral raise')).length;
      assert.ok(latCount <= 1, `${pid} Day ${day.dayNumber} duplicated Lateral Raise (${latCount}x)`);
    }
  }
  console.log('✅ PASS: Lateral Raise & Biceps Curl flexibility rules preserved without same-day lateral duplication');
}

// 5. Duration scaling (20_30_min, 30_45_min, 45_60_min) keeps compound-first order for full_gym
{
  for (const dur of ['20_30_min', '30_45_min', '45_60_min'] as const) {
    const u = makeUser('full_gym', { preferredDuration: dur });
    const res = adaptProgramToUser(getProgramById('split_ppl')!, u).adaptedProgram;
    const d1 = res.schedule[0];
    assert.ok(d1.exercises.length >= 3 && d1.exercises.length <= 6);
    assert.equal(d1.exercises[0].exerciseCategory, 'main_compound', `${dur} Day 1 must start with main_compound`);
    if (dur === '20_30_min') {
      assert.ok((d1.estimatedMinutes || 0) <= 32, `20_30_min duration should stay compact, got ${d1.estimatedMinutes}`);
    }
  }
  console.log('✅ PASS: Duration scaling (20-30, 30-45, 45-60 min) preserves compound-first hypertrophy order');
}

// 6. Strict Non-Gym Regression Boundary (zero gym machines/cables/barbells leak)
{
  const nonGymConfigs: Array<{ eq: UserAssessment['equipment']; overrides?: Partial<UserAssessment> }> = [
    { eq: 'bodyweight_only' },
    { eq: 'home_dumbbells', overrides: { hasDumbbells: true, hasBench: false } },
    { eq: 'home_dumbbells', overrides: { hasDumbbells: true, hasBench: true } },
    { eq: 'resistance_bands' },
    { eq: 'bodyweight_only', overrides: { specificEquipment: ['kettlebell'] as any } },
  ];

  for (const cfg of nonGymConfigs) {
    const u = makeUser(cfg.eq, { preferredDuration: '30_45_min', ...cfg.overrides });
    const tools = getUserEquippedTools(u.assessment, u);
    assert.ok(!tools.includes('gym_machine'), `${cfg.eq} must NOT have gym_machine`);
    assert.ok(!tools.includes('cable_machine'), `${cfg.eq} must NOT have cable_machine`);
    assert.ok(!tools.includes('barbell'), `${cfg.eq} must NOT have barbell`);
    assert.ok(!(tools as string[]).includes('kettlebell'), `${cfg.eq} must NOT emit retired kettlebell tool`);

    for (const pid of ['split_ppl', 'split_upper_lower', 'split_full_body']) {
      const res = adaptProgramToUser(getProgramById(pid)!, u).adaptedProgram;
      for (const day of res.schedule.filter((d) => !d.isRestDay)) {
        for (const ex of day.exercises) {
          const lower = ex.name.toLowerCase();
          assert.ok(!lower.includes('kettlebell'), `Retired kettlebell leaked into ${pid}: ${ex.name}`);
          for (const gymKw of GYM_ONLY_KEYWORDS) {
            assert.ok(
              !lower.includes(gymKw),
              `Non-gym user (${cfg.eq}) in ${pid} Day ${day.dayNumber} received gym-only keyword "${gymKw}": ${ex.name}`
            );
          }
          if (cfg.eq === 'home_dumbbells' && !cfg.overrides?.hasBench) {
            assert.ok(
              !ex.requiredEquipment?.includes('bench'),
              `home_dumbbells without bench received bench-required exercise: ${ex.name}`
            );
          }
        }
      }
    }
  }
  console.log('✅ PASS: Strict Non-Gym regression boundary clean across bodyweight_only, home_dumbbells (+/-bench), bands, legacy kettlebell fallback');
}

// 7. Multi-Week (Week 1..4) Full Gym & Joint Complaint Consistency
{
  const complaintProfiles: readonly BodyComplaintLocation[][] = [
    [],
    ['bahu'],
    ['siku'],
    ['lutut'],
    ['punggung_bawah'],
    ['pergelangan_kaki'],
  ];

  const bannedFullGymNames = [
    'push-up',
    'push up',
    'bodyweight squat',
    'air squat',
    'squat terkontrol',
    'bodyweight lunge',
    'forward lunge',
    'reverse lunge',
    'walking lunge',
    'inverted row',
    'dips',
    'pike push',
    'floor press',
    'floor fly',
    'floor tricep',
    'pullover',
    'kickback',
    'wall push',
    'incline wall',
  ];

  for (const splitId of ['split_full_body', 'split_ppl', 'split_upper_lower', 'split_body_part']) {
    const baseProgram = getProgramById(splitId)!;
    for (const complaints of complaintProfiles) {
      for (const week of [1, 2, 3, 4]) {
        const gymUser = makeUser(
          'full_gym',
          {
            complaints: complaints.map(makeComplaint),
            hasNoComplaints: complaints.length === 0,
            physicalLimitation: complaints.includes('lutut')
              ? 'knee_pain'
              : complaints.includes('punggung_bawah')
              ? 'lower_back_pain'
              : complaints.includes('bahu')
              ? 'shoulder_neck_tension'
              : 'none',
            hasDumbbells: true,
            hasBench: true,
            hasBarbell: true,
            hasPullUpBarAccess: true,
          },
          { currentProgramWeek: week }
        );
        const { adaptedProgram } = adaptProgramToUser(baseProgram, gymUser);
        for (const day of adaptedProgram.schedule.filter((d) => !d.isRestDay)) {
          for (const ex of day.exercises) {
            const lower = ex.name.toLowerCase();
            for (const banned of bannedFullGymNames) {
              assert.ok(
                !lower.includes(banned),
                `Week ${week} ${splitId} (${complaints.join(',') || 'none'}) leaked non-gym movement "${ex.name}"`
              );
            }
            const reqs = ex.requiredEquipment || [];
            const isBwOnly = reqs.length === 0 || reqs.every((r) => r === 'bodyweight' || r === 'mat');
            const isCore =
              ex.targetMuscle === 'Perut / Core' ||
              /(plank|crunch|leg raise|russian twist|mountain climber|dead bug|bird dog|pallof|woodchop|ab wheel|superman|hollow|toe tap)/i.test(
                lower
              );
            assert.ok(
              !isBwOnly || isCore,
              `Week ${week} ${splitId} (${complaints.join(',') || 'none'}) emitted non-core bodyweight exercise "${ex.name}"`
            );
          }
        }
      }
    }
  }
  console.log('✅ PASS: Full Gym maintains Machine-First / zero non-core bodyweight across Weeks 1-4 and joint complaints');
}

// 8. 100% Capability Registry & Image Registry Synchronization + Zero Dual-Slash Hybrids
{
  const dualExerciseSlashBlacklist = [
    ' / Diamond Push-Up',
    ' / Standard Push-Up',
    ' / Dumbbell Floor Fly',
    ' / Incline Press',
    ' / Pike Push-Up',
    ' / DB Press',
    ' / Bodyweight Squat Terkontrol',
    ' / Glute Bridge di Matras',
    ' / Hammer Curls di Matras',
    ' / Bodyweight Thruster',
  ];

  const auditUsers: Array<{ label: string; user: UserProfile }> = [
    {
      label: 'full_gym',
      user: makeUser('full_gym', {
        hasDumbbells: true,
        hasBench: true,
        hasBarbell: true,
        hasPullUpBarAccess: true,
        complaints: [makeComplaint('bahu')],
        hasNoComplaints: false,
      }),
    },
    {
      label: 'home_db_no_bench',
      user: makeUser('home_dumbbells', { hasDumbbells: true, hasBench: false }),
    },
    {
      label: 'home_db_with_bench',
      user: makeUser('home_dumbbells', { hasDumbbells: true, hasBench: true }),
    },
    {
      label: 'bodyweight_only',
      user: makeUser('bodyweight_only', { hasDumbbells: false, hasBench: false, hasPullUpBarAccess: false }),
    },
  ];

  for (const prog of WORKOUT_PROGRAMS) {
    const isRehab = prog.id === 'posture_desk_relief' || prog.id === 'joint_safe_wellness';
    for (const { label, user } of auditUsers) {
      const { adaptedProgram } = adaptProgramToUser(prog, user);
      for (const day of adaptedProgram.schedule.filter((d) => !d.isRestDay)) {
        for (const ex of day.exercises) {
          assert.ok(
            ex.capabilityExerciseId,
            `[${label}] ${prog.id} Day ${day.dayNumber} "${ex.name}" (${ex.id}) missing capabilityExerciseId`
          );
          const validInCap = Boolean(CAPABILITY_BY_ID[ex.capabilityExerciseId!]);
          assert.ok(
            validInCap,
            `[${label}] ${prog.id} "${ex.name}" has unknown capabilityExerciseId=${ex.capabilityExerciseId}`
          );

          for (const dualToken of dualExerciseSlashBlacklist) {
            assert.ok(
              !ex.name.includes(dualToken),
              `[${label}] ${prog.id} emitted unresolved dual-exercise hybrid "${ex.name}"`
            );
          }

          const resolvedImgId = resolveRegisteredExerciseImageId({
            id: ex.id,
            canonicalId: ex.canonicalId,
            capabilityExerciseId: ex.capabilityExerciseId,
            name: ex.name,
            targetMuscle: ex.targetMuscle,
            equipment: ex.equipment,
          });
          if (resolvedImgId) {
            assert.equal(
              resolvedImgId,
              ex.capabilityExerciseId,
              `[${label}] ${prog.id} "${ex.name}" (${ex.id}) resolved mismatched image ${resolvedImgId} vs capabilityExerciseId ${ex.capabilityExerciseId}`
            );
          }

          if (day.dayNumber === 1) {
            const alts = getAlternativeExercises(ex, user);
            for (const alt of alts) {
              assert.ok(
                alt.capabilityExerciseId && CAPABILITY_BY_ID[alt.capabilityExerciseId],
                `[${label}] Alternative "${alt.name}" (${alt.id}) missing valid capabilityExerciseId`
              );
              const altImgId = resolveRegisteredExerciseImageId({
                id: alt.id,
                canonicalId: alt.canonicalId,
                capabilityExerciseId: alt.capabilityExerciseId,
                name: alt.name,
                targetMuscle: alt.targetMuscle,
                equipment: alt.equipment,
              });
              if (altImgId) {
                assert.equal(
                  altImgId,
                  alt.capabilityExerciseId,
                  `[${label}] Alternative "${alt.name}" (${alt.id}) image mismatch ${altImgId} vs ${alt.capabilityExerciseId}`
                );
              }
            }
          }
        }
      }
    }
  }
  console.log('✅ PASS: 100% Menu Latihan <-> Capabilities <-> Image Registry sync with zero dual-slash hybrids & zero slot-ID bleed');
}

// 9. Preserves Completed Workouts, Performance Logs & Weekly Evaluations Across Adaptation
{
  const existingCompleted = { '2026-11-10': { dayNumber: 1, completedAt: '2026-11-10T10:00:00.000Z', exercisesCompleted: 4 } };
  const existingLogs = {
    'sub-machine-chest-press': [
      { date: '2026-11-10', weightKg: 40, reps: 10, sets: 3, rpe: 8 },
    ],
  };
  const existingEvals = [{ weekNumber: 1, date: '2026-11-12', readinessScore: 85 }];
  const userWithProgress = makeUser(
    'full_gym',
    { hasDumbbells: true, hasBench: true, hasBarbell: true, hasPullUpBarAccess: true },
    {
      currentProgramWeek: 2,
      completedWorkouts: existingCompleted as any,
      exercisePerformanceLogs: existingLogs as any,
      weeklyEvaluations: existingEvals as any,
    }
  );
  const { adaptedProgram } = adaptProgramToUser(getProgramById('split_ppl')!, userWithProgress);
  assert.ok(adaptedProgram.schedule.some((d) => !d.isRestDay && d.exercises.length > 0));
  assert.deepEqual(userWithProgress.completedWorkouts, existingCompleted);
  assert.deepEqual(userWithProgress.exercisePerformanceLogs, existingLogs);
  assert.deepEqual(userWithProgress.weeklyEvaluations, existingEvals);
  console.log('✅ PASS: Program adaptation preserves completedWorkouts, exercisePerformanceLogs, and weeklyEvaluations');
}

console.log('\n🎉 ALL MACHINE-FIRST FULL GYM & REGRESSION TESTS PASSED!');
