import { StorageService } from './storageService';
import { adaptProgramToUser, getUserEquippedTools } from './programEngine';
import { getAvailableCapabilities } from '../data/capabilitiesRegistry';
import { getProgressiveOverloadCatalog, getEffectiveCapabilities } from './capabilitySyncService';
import {
  buildAdaptiveProgramProposal,
  diffEquipmentInventory,
  extractEquipmentInventoryFromProfile,
  recommendInitialCapabilityForExercise,
  validateEquipmentInventory,
} from './equipmentAdaptationService';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { mergeUserProfiles } from './firebase';
import { UserEquipmentInventory, UserProfile } from '../types';

console.log('--- MULAI PENGUJIAN EQUIPMENT MANAGEMENT & ADAPTIVE WORKOUT PROGRAM ---');

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  } else {
    console.log('✅ PASS:', msg);
  }
}

if (typeof localStorage === 'undefined') {
  const store: Record<string, string> = {};
  (global as any).localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      for (const k of Object.keys(store)) delete store[k];
    },
  };
}

localStorage.clear();

const USER_ID = 'uid_equip_adapt_001';
const PROG_ID = 'hypertrophy_builder';
const baseProgram = WORKOUT_PROGRAMS.find((p) => p.id === PROG_ID) || WORKOUT_PROGRAMS[0];

// 1. Setup user who initially selected Bodyweight Only on Day 1 and trained consistently for 3 weeks
const initialBwUser: UserProfile = {
  id: USER_ID,
  name: 'Rafi Pratama',
  email: 'rafi@startset.app',
  createdAt: '2026-09-01T07:00:00.000Z',
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  premiumStartedAt: new Date(Date.now() - 1000).toISOString(),
  premiumExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  programStartDate: '2026-09-01',
  streakDays: 14,
  currentProgramWeek: 3,
  activeProgramId: PROG_ID,
  waterIntakeTodayMl: 1200,
  lastWaterDate: '2026-09-20',
  lastActiveDate: '2026-09-20',
  hasCompletedAssessment: true,
  onboardingAccessState: 'program_ready',
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    trainingExperience: '6_to_12m',
    equipment: 'bodyweight_only',
    specificEquipment: ['bodyweight', 'mat'],
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasDumbbells: false,
    hasBench: false,
    hasBarbell: false,
    hasPullUpBarAccess: false,
    heightCm: 174,
    weightKg: 71,
    isCompleted: true,
    completedAt: '2026-09-01T08:00:00.000Z',
  },
  completedWorkouts: {
    '2026-09-01_day_1': {
      programId: PROG_ID,
      dayNumber: 1,
      completedExercises: ['push_up', 'plank', 'bodyweight_squat'],
      durationMinutes: 20,
      completedDate: '2026-09-01',
      completedAt: '2026-09-01T08:30:00.000Z',
    },
    '2026-09-03_day_2': {
      programId: PROG_ID,
      dayNumber: 2,
      completedExercises: ['bw_pushup_main', 'bw_squat_main'],
      durationMinutes: 35,
      completedDate: '2026-09-03',
      completedAt: '2026-09-03T18:00:00.000Z',
    },
  },
  latestFitnessAssessment: {
    id: 'assess_day1_bw',
    date: '2026-09-01',
    entryType: 'guided_test',
    tests: [
      {
        id: 'push_up',
        name: 'Push-Up',
        category: 'upper_body',
        movementVariation: 'Standard Floor Push-up',
        reps: 20,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-09-01',
      },
      {
        id: 'bodyweight_squat',
        name: 'Bodyweight Squat',
        category: 'lower_body',
        movementVariation: 'Full ROM Squat',
        reps: 28,
        difficultyRating: 2,
        status: 'completed',
        measuredDate: '2026-09-01',
      },
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        movementVariation: 'Forearm Plank',
        durationSeconds: 45,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-09-01',
      },
    ],
  },
  initialBaselineAssessment: {
    id: 'assess_day1_bw',
    date: '2026-09-01',
    entryType: 'guided_test',
    tests: [
      {
        id: 'push_up',
        name: 'Push-Up',
        category: 'upper_body',
        movementVariation: 'Standard Floor Push-up',
        reps: 20,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-09-01',
      },
    ],
  },
  exercisePerformanceLogs: {
    push_up: [
      {
        id: 'log_pu_1',
        exerciseId: 'push_up',
        exerciseName: 'Push-Up',
        programId: PROG_ID,
        date: '2026-09-03',
        repsCompleted: 20,
        setsCompleted: 3,
        formQuality: 'good',
        rirObserved: 2,
      },
    ],
  },
  weeklyEvaluations: [
    {
      id: 'eval_w1',
      programId: PROG_ID,
      weekNumber: 1,
      difficultyRating: 3,
      submittedAt: '2026-09-07T20:00:00.000Z',
      completedWorkoutsCount: 4,
      totalRequiredSessions: 4,
      status: 'submitted',
    },
  ],
};

StorageService.saveCurrentUser(initialBwUser);

// TEST 1: Initial Bodyweight Only inventory extraction & strict equipment baseline
const initialInv = extractEquipmentInventoryFromProfile(initialBwUser);
assert(!initialInv.dumbbells.hasDumbbells, '1a. Pengguna awal bodyweight_only tidak memiliki dumbbell');
assert(!initialInv.bench.hasBench, '1b. Pengguna awal bodyweight_only tidak memiliki bench');

const initialCatalog = getAvailableCapabilities(initialBwUser.assessment!.equipment, {
  hasDumbbells: initialInv.dumbbells.hasDumbbells,
  hasBench: initialInv.bench.hasBench,
  hasPullUpBarAccess: initialInv.pullUpBar.hasPullUpBar,
  hasBarbell: initialInv.barbell.hasBarbell,
  specificEquipment: initialBwUser.assessment!.specificEquipment,
});
assert(
  !initialCatalog.some((c) => c.equipmentType === 'dumbbell'),
  '1c. Capability Registry awal tidak menampilkan gerakan dumbbell saat belum dimiliki'
);

// TEST 2: Adding Pair of Adjustable Dumbbells (2-16 kg) WITHOUT a bench
const dbNoBenchInv: UserEquipmentInventory = {
  ...initialInv,
  environment: 'home',
  dumbbells: {
    hasDumbbells: true,
    quantityMode: 'pair',
    dumbbellType: 'adjustable',
    adjustableMinWeightKg: 2,
    adjustableMaxWeightKg: 16,
    adjustableStepKg: 2,
    minWeightKg: 2,
    maxWeightKg: 16,
    weightStepKg: 2,
  },
  bench: {
    hasBench: false,
    benchType: 'flat',
  },
};

const validationOk = validateEquipmentInventory(dbNoBenchInv, 'id');
assert(validationOk.isValid, '2a. Validasi inventaris adjustable dumbbell (2-16 kg) berhasil');

const badFixedInv: UserEquipmentInventory = {
  ...dbNoBenchInv,
  dumbbells: { hasDumbbells: true, quantityMode: 'pair', dumbbellType: 'fixed', fixedWeightKg: 0 },
};
assert(!validateEquipmentInventory(badFixedInv, 'id').isValid, '2b. Validasi menolak berat fixed dumbbell <= 0');

const diffDbNoBench = diffEquipmentInventory(initialInv, dbNoBenchInv, 'id');
assert(
  diffDbNoBench.hasMeaningfulChange && diffDbNoBench.addedTools.includes('dumbbells'),
  '2c. Deteksi perubahan equipment mendeteksi penambahan dumbbell'
);

const proposalNoBench = buildAdaptiveProgramProposal({
  user: initialBwUser,
  baseProgram,
  previousInventory: initialInv,
  nextInventory: dbNoBenchInv,
  language: 'id',
});

assert(
  proposalNoBench.dayChanges.some((c) => c.action !== 'kept'),
  '2d. Proposal adaptasi mendeteksi slot latihan yang diadaptasi untuk dumbbell baru'
);
assert(
  proposalNoBench.dayChanges.some((c) => c.proposedExerciseName.toLowerCase().includes('floor press')),
  '2e. Tanpa bench, dada memakai Dumbbell Floor Press (tidak memakai Dumbbell Bench Press)'
);
assert(
  !proposalNoBench.dayChanges.some((c) => c.proposedExerciseName.toLowerCase().includes('bench press')),
  '2f. Tanpa bench, TIDAK ADA gerakan Dumbbell Bench Press di proposal adaptasi'
);
assert(
  proposalNoBench.newlyUnlockedCapabilityIds.includes('dumbbell_bench_press') &&
    proposalNoBench.newlyUnlockedCapabilityIds.includes('dumbbell_biceps_curl') &&
    proposalNoBench.newlyUnlockedCapabilityIds.includes('dumbbell_goblet_squat') &&
    !proposalNoBench.newlyUnlockedCapabilityIds.some((id) => id.includes('kettlebell')),
  '2g. Capability baru yang terbuka saat menambah dumbbell menyertakan dumbbell_bench_press, dumbbell_biceps_curl, dan dumbbell_goblet_squat tanpa kettlebell'
);

// TEST 3: Save inventory WITH pending proposal -> Capability Registry & Progressive Overload unlock immediately,
//         while active workout schedule stays deferred on previous schedule until explicit confirmation!
const stagedUser = StorageService.saveEquipmentInventory(dbNoBenchInv, {
  previousAssessmentSnapshot: initialBwUser.assessment,
  proposal: proposalNoBench,
})!;

assert(Boolean(stagedUser.pendingEquipmentAdaptation), '3a. Pending equipment adaptation tersimpan menunggu konfirmasi user');
assert(
  Boolean(stagedUser.appliedProgramEquipmentOverride),
  '3b. appliedProgramEquipmentOverride mempertahankan jadwal lama sebelum konfirmasi'
);

// Effective workout user uses appliedProgramEquipmentOverride until confirmed
const deferredWorkoutUser: UserProfile = stagedUser.appliedProgramEquipmentOverride
  ? {
      ...stagedUser,
      assessment: stagedUser.appliedProgramEquipmentOverride,
      equipmentInventory: undefined,
      equipmentUpdatedAt: undefined,
    }
  : stagedUser;

const deferredSchedule = adaptProgramToUser(baseProgram, deferredWorkoutUser).adaptedProgram;
const deferredNames = deferredSchedule.schedule
  .flatMap((d) => d.exercises.map((e) => e.name.toLowerCase()));
assert(
  !deferredNames.some((n) => n.includes('dumbbell floor press')),
  '3c. Sebelum konfirmasi, jadwal workout aktif belum langsung diganti tanpa izin pengguna'
);

// Single Source of Truth Sync (Capabilities Registry & Progressive Overload immediately reflect new dumbbells)
const unlockedCapsNoBench = getAvailableCapabilities(stagedUser.assessment!.equipment, {
  hasDumbbells: stagedUser.equipmentInventory!.dumbbells.hasDumbbells,
  hasBench: stagedUser.equipmentInventory!.bench.hasBench,
  hasPullUpBarAccess: stagedUser.equipmentInventory!.pullUpBar.hasPullUpBar,
  hasBarbell: stagedUser.equipmentInventory!.barbell.hasBarbell,
  specificEquipment: stagedUser.assessment!.specificEquipment,
});
assert(
  unlockedCapsNoBench.some((c) => c.id === 'dumbbell_bench_press') &&
    unlockedCapsNoBench.some((c) => c.id === 'dumbbell_biceps_curl') &&
    unlockedCapsNoBench.some((c) => c.id === 'dumbbell_goblet_squat'),
  '3d. Exercise Capability Registry langsung membuka gerakan dumbbell yang sesuai'
);

const overloadCatalog = getProgressiveOverloadCatalog(stagedUser, deferredSchedule);
const chestPressItem = overloadCatalog.find((it) => it.id === 'dumbbell_bench_press');
assert(
  Boolean(chestPressItem && chestPressItem.matchesUserEquipment),
  '3e. Progressive Overload langsung menampilkan Dumbbell Chest / Floor Press dengan ID konsisten'
);

// Smart Recommendation Check: Advisory only, ZERO fabricated capability records or fake logs!
const effectiveBeforeConfirm = getEffectiveCapabilities(stagedUser);
assert(
  !effectiveBeforeConfirm.resistanceMap['dumbbell_bench_press'],
  '3f. Gerakan baru yang belum pernah dicatat TIDAK boleh memiliki data kemampuan palsu'
);
assert(
  !(stagedUser.exercisePerformanceLogs?.['dumbbell_bench_press']?.length),
  '3g. Gerakan baru yang belum pernah dilakukan TIDAK boleh memiliki log Progressive Overload palsu'
);

const recFloorPress = recommendInitialCapabilityForExercise(
  unlockedCapsNoBench.find((c) => c.id === 'dumbbell_bench_press')!,
  stagedUser,
  dbNoBenchInv,
  'id'
);
assert(
  typeof recFloorPress.weightKg === 'number' &&
    recFloorPress.weightKg >= 2 &&
    recFloorPress.weightKg <= 16,
  `3h. Sistem rekomendasi beban awal menghasilkan berat aman dalam rentang dumbbell (${recFloorPress.weightKg} kg)`
);

// TEST 4: Confirm Adaptive Program -> Snapshot saved + Active schedule adapted + Zero Progress Reset
const confirmedUser = StorageService.applyEquipmentProgramAdaptation({
  previousScheduleSnapshot: deferredSchedule.schedule,
  programId: deferredSchedule.id,
  programTitle: deferredSchedule.title,
  previousTools: getUserEquippedTools(deferredWorkoutUser.assessment, deferredWorkoutUser),
})!;

assert(!confirmedUser.pendingEquipmentAdaptation, '4a. Pending adaptation bersih setelah konfirmasi');
assert(!confirmedUser.appliedProgramEquipmentOverride, '4b. Override dilepas sehingga jadwal adaptif aktif');
assert(
  (confirmedUser.programAdaptationHistory || []).length === 1 &&
    confirmedUser.programAdaptationHistory![0].schedule.length === deferredSchedule.schedule.length,
  '4c. Snapshot program sebelumnya diarsipkan ke programAdaptationHistory'
);

const adaptedActive = adaptProgramToUser(baseProgram, confirmedUser).adaptedProgram;
const adaptedNames = adaptedActive.schedule.flatMap((d) => d.exercises.map((e) => e.name.toLowerCase()));
assert(
  adaptedNames.some((n) => n.includes('dumbbell') && !n.includes('bench press')),
  '4d. Jadwal aktif memakai gerakan dumbbell aman (tanpa bench press)'
);
assert(
  adaptedNames.some((n) => n.includes('plank') || n.includes('push-up') || n.includes('lunge')),
  '4e. Gerakan bodyweight yang masih relevan tetap dipertahankan dalam program'
);

// ZERO PROGRESS RESET ASSERTIONS
assert(confirmedUser.streakDays === 14, '4f. Streak latihan (14 hari) TIDAK tereset');
assert(
  Object.keys(confirmedUser.completedWorkouts || {}).length === 2,
  '4g. Jumlah total workout selesai & riwayat workout TIDAK tereset'
);
assert(
  confirmedUser.exercisePerformanceLogs?.['push_up']?.length === 1,
  '4h. Riwayat Progressive Overload lama tetap utuh'
);
assert(
  confirmedUser.initialBaselineAssessment?.tests?.[0]?.reps === 20,
  '4i. Baseline Assessment Day 1 tetap utuh tanpa harus mengulang Assessment'
);
assert(confirmedUser.programStartDate === '2026-09-01', '4j. Program start date tetap utuh');
assert(confirmedUser.weeklyEvaluations?.length === 1, '4k. Evaluasi mingguan tetap utuh');
assert(confirmedUser.currentProgramWeek === 3, '4l. Minggu program berjalan (Minggu 3) tetap utuh');

// TEST 5: Adding Bench + Barbell later unlocks Bench Press in proposal & Barbell movements in Catalog (with ZERO Kettlebell)
const withBenchAndBarbell: UserEquipmentInventory = {
  ...dbNoBenchInv,
  bench: { hasBench: true, benchType: 'adjustable_incline' },
  barbell: { hasBarbell: true, barWeightKg: 20, maxTotalWeightKg: 100 },
};
const proposalBenchBarbell = buildAdaptiveProgramProposal({
  user: confirmedUser,
  baseProgram,
  previousInventory: dbNoBenchInv,
  nextInventory: withBenchAndBarbell,
  language: 'id',
});
assert(
  proposalBenchBarbell.dayChanges.some((c) => c.proposedExerciseName.toLowerCase().includes('bench press')) &&
    proposalBenchBarbell.newlyUnlockedCapabilityIds.includes('barbell_bench_press') &&
    proposalBenchBarbell.newlyUnlockedCapabilityIds.includes('barbell_row') &&
    !proposalBenchBarbell.newlyUnlockedCapabilityIds.some((id) => id.includes('kettlebell')),
  '5a. Menambahkan Bench & Barbell membuka Dumbbell Bench Press serta gerakan Barbell tanpa kettlebell'
);

// TEST 6: Log performance on Dumbbell Floor Press, then REMOVE Dumbbells -> Historical logs remain accessible!
StorageService.saveEquipmentInventory(withBenchAndBarbell);
StorageService.recordExercisePerformance({
  id: 'log_db_fp_1',
  exerciseId: 'dumbbell_bench_press',
  exerciseName: 'Dumbbell Floor Press',
  programId: PROG_ID,
  date: '2026-09-20',
  weightKg: 10,
  repsCompleted: 10,
  setsCompleted: 3,
  formQuality: 'good',
});

const removedDbInv: UserEquipmentInventory = {
  ...withBenchAndBarbell,
  dumbbells: { ...withBenchAndBarbell.dumbbells, hasDumbbells: false },
};
const afterRemovalUser = StorageService.saveEquipmentInventory(removedDbInv)!;
const overloadAfterRemoval = getProgressiveOverloadCatalog(afterRemovalUser, adaptedActive);
const removedDbLogEntry = overloadAfterRemoval.find((it) => it.id === 'dumbbell_bench_press');
assert(
  Boolean(removedDbLogEntry && removedDbLogEntry.hasLogs && !removedDbLogEntry.matchesUserEquipment),
  '6a. Setelah dumbbell dihapus, log Progressive Overload Dumbbell Floor Press tetap tersimpan dan dapat diakses'
);
assert(afterRemovalUser.streakDays === 14, '6b. Penghapusan equipment tidak mereset streak');

// TEST 7: Firestore mergeUserProfiles preserves equipmentInventory, programStartDate, and snapshot history
const mergedRemoteLocal = mergeUserProfiles(
  {
    ...initialBwUser,
    programStartDate: '2026-09-01',
    equipmentUpdatedAt: '2026-09-01T08:00:00.000Z',
  },
  afterRemovalUser
);
assert(
  Boolean(mergedRemoteLocal.equipmentInventory?.bench?.hasBench) &&
    Boolean(mergedRemoteLocal.equipmentInventory?.barbell?.hasBarbell) &&
    mergedRemoteLocal.programStartDate === '2026-09-01' &&
    (mergedRemoteLocal.programAdaptationHistory || []).length === 1,
  '7a. mergeUserProfiles mempertahankan equipmentInventory terbaru, programStartDate awal, dan riwayat snapshot'
);

// TEST 8: Legacy user with historical kettlebell logs & specificEquipment does not crash or emit kettlebell recommendations
const legacyKbUser: UserProfile = {
  ...confirmedUser,
  assessment: {
    ...(confirmedUser.assessment!),
    equipment: 'home_dumbbells',
    hasDumbbells: true,
    specificEquipment: ['bodyweight', 'mat', 'dumbbells', 'kettlebell' as any],
  },
  exercisePerformanceLogs: {
    ...(confirmedUser.exercisePerformanceLogs || {}),
    kettlebell_swing: [
      {
        id: 'legacy_kb_swing_1',
        exerciseId: 'kettlebell_swing',
        exerciseName: 'Kettlebell Swing',
        programId: PROG_ID,
        date: '2026-08-20',
        weightKg: 12,
        repsCompleted: 15,
        setsCompleted: 3,
        formQuality: 'good',
      },
    ],
  },
};
const legacyTools = getUserEquippedTools(legacyKbUser.assessment, legacyKbUser);
assert(
  !(legacyTools as string[]).includes('kettlebell'),
  '8a. Profil lama dengan specificEquipment kettlebell tidak mengaktifkan tool kettlebell lagi'
);
const legacyAdapted = adaptProgramToUser(baseProgram, legacyKbUser).adaptedProgram;
assert(
  legacyAdapted.schedule
    .flatMap((d) => d.exercises)
    .every((ex) => !ex.name.toLowerCase().includes('kettlebell') && !ex.equipment.toLowerCase().includes('kettlebell')),
  '8b. Rekomendasi program pengguna lama bebas dari gerakan kettlebell dan memakai alternatif dumbbell'
);
const legacyPoCatalog = getProgressiveOverloadCatalog(legacyKbUser, legacyAdapted);
assert(
  legacyKbUser.exercisePerformanceLogs?.kettlebell_swing?.length === 1 &&
    legacyPoCatalog.length === 65 &&
    !legacyPoCatalog.some((it) => it.id === 'kettlebell_swing' || it.id === 'kettlebell_goblet_squat' || it.id === 'kettlebell_row' || it.id === 'kettlebell_overhead_press' || it.isSupersetOrCustom),
  '8c. Riwayat raw Kettlebell Swing tetap aman tersimpan di user logs sementara katalog aktif PO terkunci ke 65 gerakan resmi bebas kettlebell'
);

console.log('--- SEMUA PENGUJIAN EQUIPMENT MANAGEMENT & ADAPTIVE PROGRAM BERHASIL ---');
