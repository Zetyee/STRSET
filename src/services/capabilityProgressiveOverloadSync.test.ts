import { StorageService } from './storageService';
import {
  auditCatalogCapabilityCoverage,
  buildProgressChartPoints,
  classifyUnmappedExerciseReason,
  filterPerformanceLogsByRange,
  getEffectiveCapabilities,
  getHistoricalLoggedExercises,
  getProgressiveOverloadCatalog,
  getUnmappedPerformanceLogsForAudit,
  resolveCapabilityMapping,
  resolveWarmupMobilityMapping,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import { findUserRecordedLoad, SUBSTITUTION_EXERCISES } from './programEngine';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import {
  ALL_CAPABILITY_EXERCISES,
  CAPABILITY_BY_ID,
  getCapabilityMeasurementMode,
} from '../data/capabilitiesRegistry';
import { mergeUserProfiles } from './firebase';
import { ExercisePerformanceLog, UserProfile } from '../types';

console.log('--- MULAI PENGUJIAN INTEGRASI EXERCISE CAPABILITY REGISTRY & PROGRESSIVE OVERLOAD ---');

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

const USER_ID = 'uid_sync_test_001';

// Setup user with Day 1 Assessment baseline:
// - push_up: 12 reps
// - plank: 35s
// - bodyweight_squat: 22 reps
// - dumbbell_bench_press: 10 kg x 10 reps (3 sets)
const initialUser: UserProfile = {
  id: USER_ID,
  name: 'Budi Santoso',
  email: 'budi@startset.app',
  createdAt: '2026-10-01T08:00:00.000Z',
  membershipTier: 'premium',
  subscriptionStatus: 'premium_active',
  premiumStartedAt: new Date(Date.now() - 1000).toISOString(),
  premiumExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'home_dumbbells',
    specificEquipment: ['bodyweight', 'dumbbells'],
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasDumbbells: true,
    hasPullUpBarAccess: false,
    heightCm: 173,
    weightKg: 70,
    targetWeightKg: 74,
    isCompleted: true,
    completedAt: '2026-10-01T09:00:00.000Z',
  },
  activeProgramId: 'hypertrophy_builder',
  latestFitnessAssessment: {
    id: 'assess_day1_baseline',
    date: '2026-10-01',
    entryType: 'guided_test',
    tests: [
      {
        id: 'push_up',
        name: 'Push-up',
        category: 'upper_body',
        movementVariation: 'Standard Floor Push-up',
        reps: 12,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-10-01',
      },
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        movementVariation: 'Forearm Plank',
        durationSeconds: 35,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-10-01',
      },
      {
        id: 'bodyweight_squat',
        name: 'Bodyweight Squat',
        category: 'lower_body',
        movementVariation: 'Bodyweight Air Squat',
        reps: 22,
        difficultyRating: 2,
        status: 'completed',
        measuredDate: '2026-10-01',
      },
    ],
    dumbbellRecords: [
      {
        id: 'dumbbell_bench_press',
        exerciseName: 'Dumbbell Bench Press',
        loadType: 'per_dumbbell',
        weightKg: 10,
        reps: 10,
        sets: 3,
        measuredDate: '2026-10-01',
      },
    ],
  },
  fitnessAssessmentHistory: [],
  completedWorkouts: {},
  streakDays: 0,
  lastActiveDate: '2026-10-01',
  onboardingAccessState: 'program_ready',
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-10-01',
};

StorageService.saveCurrentUser(initialUser);

// -------------------------------------------------------------
// SUITE 1: PEMETAAN GERAKAN & PERLINDUNGAN BASELINE DAY 1
// -------------------------------------------------------------
console.log('\n[Suite 1: Pemetaan Gerakan & Perlindungan Baseline Day 1]');

const mapFloorPress = resolveCapabilityMapping({
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Floor Press',
  weightKg: 12,
  loadType: 'per_dumbbell',
});
assert(
  mapFloorPress?.capabilityExerciseId === 'dumbbell_bench_press',
  'Program slot hyp-1-1 (Dumbbell Floor Press) terpetakan ke dumbbell_bench_press'
);
assert(
  Boolean(mapFloorPress?.movementVariation?.includes('Floor Press')),
  'Variasi gerakan Floor Press terdeteksi otomatis'
);

const mapAdaptedSlot = resolveCapabilityMapping({
  exerciseId: 'ex-1-1',
  exerciseName: 'Leg Press 45° Mesin',
  equipment: 'machine',
  weightKg: 80,
});
assert(
  mapAdaptedSlot?.capabilityExerciseId === 'leg_press',
  'Program slot teradaptasi ex-1-1 (Leg Press 45° Mesin) terpetakan ke leg_press'
);

const mapSuperset = resolveCapabilityMapping({
  exerciseId: 'hyp-3-6',
  exerciseName: 'Dumbbell Bicep Curl & Tricep Kickback Superset',
  weightKg: 6,
});
assert(
  mapSuperset === null,
  'Superset gabungan tidak dipaksa terpetakan ke satu gerakan Registry'
);

const mapMobility = resolveCapabilityMapping({
  exerciseId: 'mob-1',
  exerciseName: 'Cat-Cow Gentle Spine Flow',
});
const warmupMobilityResolved = resolveWarmupMobilityMapping({
  exerciseId: 'mob-1',
  exerciseName: 'Cat-Cow Gentle Spine Flow',
});
assert(
  mapMobility === null && warmupMobilityResolved === null,
  'Gerakan non-65 Cat-Cow Gentle Spine Flow ditolak baik di Main Workout / PO Registry maupun resolveWarmupMobilityMapping (Single Source of Truth 65)'
);

const mapUnknownCustom = resolveCapabilityMapping({
  exerciseId: 'custom-experimental-1',
  exerciseName: 'Gerakan Eksperimental Rahasia',
});
assert(
  mapUnknownCustom === null,
  'Gerakan custom tak dikenal tanpa pasangan Registry mengembalikan null untuk ditandai audit'
);

const loadedDay1 = StorageService.getCurrentUser()!;
assert(
  loadedDay1.initialBaselineAssessment?.tests.find((t) => t.id === 'push_up')?.reps === 12,
  'Snapshot initialBaselineAssessment menyimpan Day 1 push-up 12 reps secara permanen'
);

// -------------------------------------------------------------
// SUITE 2: LOG PERTAMA PROGRESSIVE OVERLOAD OTOMATIS MASUK REGISTRY (KETENTUAN 1)
// -------------------------------------------------------------
console.log('\n[Suite 2: Log Pertama Progressive Overload -> Registry Otomatis]');

const afterFirstLog = StorageService.recordExercisePerformance({
  id: 'po_1760000001000',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-10-08',
  recordedAt: '2026-10-08T10:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 14,
  loadType: 'per_dumbbell',
  movementVariation: 'Flat Dumbbell Bench Press',
  rirObserved: 2,
  formQuality: 'good',
  isValidated: true,
})!;

const eff1 = getEffectiveCapabilities(afterFirstLog);
const dbBench1 = eff1.resistanceMap['dumbbell_bench_press'];
assert(dbBench1 !== undefined, 'Dumbbell Bench Press hadir di Registry setelah log pertama');
assert(dbBench1.record.weightKg === 14, 'Beban terkini Dumbbell Bench Press otomatis menjadi 14 kg');
assert(dbBench1.record.reps === 12, 'Repetisi terkini Dumbbell Bench Press otomatis menjadi 12 reps');
assert(dbBench1.source === 'progressive_overload', 'Sumber tercatat sebagai progressive_overload');
assert(dbBench1.baseline?.weightKg === 10, 'Baseline Day 1 (10 kg) tetap tersimpan sebagai referensi');
assert(
  afterFirstLog.initialBaselineAssessment?.dumbbellRecords?.find(
    (r) => r.id === 'dumbbell_bench_press'
  )?.weightKg === 10,
  'initialBaselineAssessment tidak tertimpa oleh log Progressive Overload'
);

// Check unlogged exercise still shows Day 1 baseline (Ketentuan 8)
const squatDay1 = eff1.bodyweightMap['bodyweight_squat'];
assert(squatDay1?.record.reps === 22, 'Bodyweight Squat yang belum dilog PO tetap menampilkan baseline Day 1 (22 reps)');
assert(squatDay1?.source === 'initial_assessment', 'Sumber Bodyweight Squat tetap initial_assessment');

// -------------------------------------------------------------
// SUITE 3: PERKEMBANGAN BERIKUTNYA (BULAN DEPAN) & RIWAYAT PENUH TERJAGA (KETENTUAN 2, 3, 5)
// -------------------------------------------------------------
console.log('\n[Suite 3: Progres Bulan Berikutnya & Preservasi Seluruh Riwayat]');

StorageService.recordExercisePerformance({
  id: 'po_1762700002000',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Incline Dumbbell Bench Press',
  date: '2026-11-09',
  recordedAt: '2026-11-09T11:30:00.000Z',
  setsCompleted: 4,
  repsCompleted: 10,
  weightKg: 18,
  loadType: 'per_dumbbell',
  movementVariation: 'Incline Dumbbell Press',
  rirObserved: 2,
  formQuality: 'good',
  isValidated: true,
});

// Log plank (time-based) and push_up
StorageService.recordExercisePerformance({
  id: 'po_1762700003000',
  userId: USER_ID,
  exerciseId: 'plank',
  exerciseName: 'Forearm Plank',
  date: '2026-11-09',
  recordedAt: '2026-11-09T11:45:00.000Z',
  setsCompleted: 3,
  repsCompleted: 65,
  durationSeconds: 65,
  weightKg: 0,
  loadType: 'bodyweight',
  movementVariation: 'Forearm Plank',
  formQuality: 'good',
  isValidated: true,
});

const afterNextMonth = StorageService.getCurrentUser()!;
const poHistoryHyp = afterNextMonth.exercisePerformanceLogs?.['hyp-1-1'] || [];
assert(poHistoryHyp.length === 2, 'Seluruh riwayat Progressive Overload (2 sesi) tetap tersimpan utuh');
assert(poHistoryHyp[0].weightKg === 18, 'Riwayat PO terurut kronologis terbaru di urutan pertama (18 kg)');
assert(poHistoryHyp[1].weightKg === 14, 'Riwayat PO sesi pertama (14 kg) tidak terhapus');

const eff2 = getEffectiveCapabilities(afterNextMonth);
assert(
  eff2.resistanceMap['dumbbell_bench_press'].record.weightKg === 18,
  'Registry bulan berikutnya otomatis terbarui ke 18 kg tanpa input ulang'
);
assert(
  eff2.resistanceMap['dumbbell_bench_press'].record.movementVariation === 'Incline Dumbbell Press',
  'Variasi gerakan Registry diperbarui sesuai performa terbaru'
);
assert(
  eff2.bodyweightMap['plank'].record.durationSeconds === 65,
  'Gerakan berbasis waktu (Plank) otomatis terbarui ke 65 detik di Registry'
);

// Also test calling syncCapabilitiesFromPerformanceLogs repeatedly never lets Day 1 overwrite PO
const resynced = syncCapabilitiesFromPerformanceLogs(JSON.parse(JSON.stringify(afterNextMonth)));
assert(
  resynced.latestFitnessAssessment?.dumbbellRecords?.find(
    (r) => r.capabilityExerciseId === 'dumbbell_bench_press'
  )?.weightKg === 18,
  'Re-sinkronisasi tidak menyebabkan baseline Day 1 menimpa progres PO terbaru'
);

// -------------------------------------------------------------
// SUITE 4: DATA TIDAK VALID / BELUM TERVALIDASI & UNMAPPED EXERCISE (KETENTUAN 3 & 7)
// -------------------------------------------------------------
console.log('\n[Suite 4: Penolakan Data Tidak Valid & Gerakan Tanpa Pasangan]');

StorageService.recordExercisePerformance({
  id: 'po_invalid_unconfirmed',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-12',
  recordedAt: '2026-11-12T10:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 8,
  weightKg: 30,
  formQuality: 'good',
  isValidated: false, // Estimasi otomatis belum dikonfirmasi
});

StorageService.recordExercisePerformance({
  id: 'po_wrong_user',
  userId: 'other_user_999',
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-12',
  recordedAt: '2026-11-12T10:05:00.000Z',
  setsCompleted: 3,
  repsCompleted: 10,
  weightKg: 40,
  formQuality: 'good',
  isValidated: true,
});

StorageService.recordExercisePerformance({
  id: 'po_zero_weight_dumbbell',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-12',
  recordedAt: '2026-11-12T10:10:00.000Z',
  setsCompleted: 3,
  repsCompleted: 10,
  weightKg: 0,
  formQuality: 'good',
  isValidated: true,
});

StorageService.recordExercisePerformance({
  id: 'po_superset_valid',
  userId: USER_ID,
  exerciseId: 'hyp-3-6',
  exerciseName: 'Dumbbell Bicep Curl & Tricep Kickback Superset',
  date: '2026-11-12',
  recordedAt: '2026-11-12T10:15:00.000Z',
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 8,
  formQuality: 'good',
  isValidated: true,
});

const afterInvalidCheck = StorageService.getCurrentUser()!;
const eff3 = getEffectiveCapabilities(afterInvalidCheck);
assert(
  eff3.resistanceMap['dumbbell_bench_press'].record.weightKg === 18,
  'Log isValidated=false, userId salah, dan beban 0 kg untuk dumbbell TIDAK menimpa Registry (tetap 18 kg)'
);
assert(
  eff3.resistanceMap['dumbbell_biceps_curl'] === undefined,
  'Superset gabungan tetap tercatat di log PO tanpa memaksa Registry Dumbbell Biceps Curl terisi'
);
assert(
  (afterInvalidCheck.exercisePerformanceLogs?.['hyp-3-6']?.length || 0) === 1,
  'Riwayat PO gerakan tanpa pasangan tetap aman tersimpan di exercisePerformanceLogs'
);

// -------------------------------------------------------------
// SUITE 5: GANTI PROGRAM LATIHAN & PENYELARASAN LINTAS PROGRAM (KETENTUAN 9)
// -------------------------------------------------------------
console.log('\n[Suite 5: Switch Program Tidak Menghapus History & Mempertahankan Registry]');

const switchedUser = StorageService.switchProgram('split_ppl')!;
assert(switchedUser.activeProgramId === 'split_ppl', 'Program aktif berhasil diganti ke split_ppl');

const effAfterSwitch = getEffectiveCapabilities(switchedUser);
assert(
  effAfterSwitch.resistanceMap['dumbbell_bench_press'].record.weightKg === 18,
  'Setelah switch program, kapasitas Dumbbell Bench Press di Registry tetap 18 kg (tidak kembali ke Day 1)'
);
assert(
  (switchedUser.exercisePerformanceLogs?.['hyp-1-1']?.length || 0) >= 2,
  'Riwayat PO dari program sebelumnya tetap tersimpan utuh setelah ganti program'
);

const historicalExercises = getHistoricalLoggedExercises(switchedUser, new Set());
assert(
  historicalExercises.some((item) => item.id === 'hyp-1-1'),
  'getHistoricalLoggedExercises tetap menampilkan gerakan riwayat program sebelumnya di modal PO'
);

const programEngineLoad = findUserRecordedLoad(
  'dumbbell_bench_press',
  'Dumbbell Bench Press',
  switchedUser
);
assert(
  programEngineLoad?.weightKg === 18,
  'programEngine.findUserRecordedLoad membaca beban PO terbaru (18 kg) pada program baru'
);

// -------------------------------------------------------------
// SUITE 6: MULTI-DEVICE MERGE & KEAMANAN HAPUS REGISTRY (KETENTUAN 6 & 10)
// -------------------------------------------------------------
console.log('\n[Suite 6: Multi-Device Merge & Penghapusan Record Registry Aman]');

const deviceLocal = StorageService.getCurrentUser()!;
const deviceRemote: UserProfile = JSON.parse(JSON.stringify(deviceLocal));
deviceRemote.exercisePerformanceLogs = {
  ...deviceRemote.exercisePerformanceLogs,
  'hyp-1-1': [
    {
      id: 'po_remote_newer_1',
      userId: USER_ID,
      exerciseId: 'hyp-1-1',
      exerciseName: 'Dumbbell Bench Press',
      date: '2026-11-15',
      recordedAt: '2026-11-15T09:00:00.000Z',
      setsCompleted: 4,
      repsCompleted: 10,
      weightKg: 20,
      loadType: 'per_dumbbell',
      movementVariation: 'Flat Dumbbell Bench Press',
      formQuality: 'good',
      isValidated: true,
    },
    ...(deviceRemote.exercisePerformanceLogs?.['hyp-1-1'] || []),
  ],
};

const merged = mergeUserProfiles(deviceLocal, deviceRemote);
const mergedBench = getEffectiveCapabilities(merged).resistanceMap['dumbbell_bench_press'];
assert(mergedBench.record.weightKg === 20, 'Multi-device merge memilih log PO tervalidasi terbaru (20 kg) tanpa duplikasi');

const mergedHypIds = new Set((merged.exercisePerformanceLogs?.['hyp-1-1'] || []).map((l) => l.id));
assert(
  mergedHypIds.size === (merged.exercisePerformanceLogs?.['hyp-1-1'] || []).length,
  'Deduplikasi exercisePerformanceLogs memastikan tidak ada log duplikat saat sync'
);

// Deleting a capability record removes card from Registry without erasing PO history or baseline
StorageService.deleteCapabilityRecord('resistance', 'dumbbell_bench_press');
const afterDelete = StorageService.getCurrentUser()!;
const effAfterDelete = getEffectiveCapabilities(afterDelete);
assert(
  effAfterDelete.resistanceMap['dumbbell_bench_press'] === undefined,
  'deleteCapabilityRecord menyembunyikan kartu Registry dengan aman'
);
assert(
  (afterDelete.exercisePerformanceLogs?.['hyp-1-1']?.length || 0) >= 2,
  'Penghapusan kartu Registry TIDAK menghapus riwayat Progressive Overload'
);
assert(
  afterDelete.initialBaselineAssessment?.dumbbellRecords?.find(
    (r) => r.id === 'dumbbell_bench_press'
  )?.weightKg === 10,
  'Penghapusan kartu Registry TIDAK menghapus baseline Day 1 historis'
);

// -------------------------------------------------------------
// SUITE 7: HAPUS LOG PROGRESSIVE OVERLOAD, ROLLBACK REGISTRY & MULTI-DEVICE TOMBSTONE
// -------------------------------------------------------------
console.log('\n[Suite 7: Hapus Catatan PO, Rollback Registry ke Baseline, Guard Kepemilikan & Tombstone]');

const deleteSuiteUser: UserProfile = JSON.parse(JSON.stringify(initialUser));
StorageService.saveCurrentUser(deleteSuiteUser);

// Record two valid logs for dumbbell_bench_press (14 kg then 20 kg)
StorageService.recordExercisePerformance({
  id: 'po_del_bench_1',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-01',
  recordedAt: '2026-11-01T08:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 10,
  weightKg: 14,
  loadType: 'per_dumbbell',
  movementVariation: 'Flat Dumbbell Bench Press',
  formQuality: 'good',
  isValidated: true,
});

StorageService.recordExercisePerformance({
  id: 'po_del_bench_2',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-10',
  recordedAt: '2026-11-10T09:30:00.000Z',
  setsCompleted: 4,
  repsCompleted: 8,
  weightKg: 20,
  loadType: 'per_dumbbell',
  movementVariation: 'Incline Dumbbell Press',
  formQuality: 'good',
  isValidated: true,
});

// Also record an exercise WITHOUT Day 1 baseline (dumbbell_goblet_squat)
StorageService.recordExercisePerformance({
  id: 'po_del_goblet_1',
  userId: USER_ID,
  exerciseId: 'goblet_squat',
  exerciseName: 'Dumbbell Goblet Squat',
  date: '2026-11-10',
  recordedAt: '2026-11-10T10:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 16,
  loadType: 'total_both',
  movementVariation: 'Dumbbell Goblet Squat',
  formQuality: 'good',
  isValidated: true,
});

// Ownership guard: log owned by another user cannot be deleted
const userWithForeignLog = StorageService.getCurrentUser()!;
userWithForeignLog.exercisePerformanceLogs = {
  ...userWithForeignLog.exercisePerformanceLogs,
  'foreign-ex': [
    {
      id: 'po_foreign_1',
      userId: 'other_user_abc',
      exerciseId: 'foreign-ex',
      exerciseName: 'Barbell Row',
      date: '2026-11-10',
      recordedAt: '2026-11-10T11:00:00.000Z',
      setsCompleted: 3,
      repsCompleted: 10,
      weightKg: 50,
      formQuality: 'good',
      isValidated: true,
    },
  ],
};
StorageService.saveCurrentUser(userWithForeignLog);

const foreignDeleteAttempt = StorageService.deleteExercisePerformanceLog('foreign-ex', 'po_foreign_1');
assert(foreignDeleteAttempt.deleted === false, 'deleteExercisePerformanceLog menolak penghapusan log milik user lain');

// Delete latest bench log (20 kg) -> Registry recalculates back to 2nd latest (14 kg)
const deletePartial = StorageService.deleteExercisePerformanceLog('hyp-1-1', 'po_del_bench_2');
assert(deletePartial.deleted === true && !deletePartial.restoredFromBaseline, 'Penghapusan 1 log berhasil tanpa trigger full baseline rollback');
const effAfterPartialDel = getEffectiveCapabilities(deletePartial.user!);
assert(
  effAfterPartialDel.resistanceMap['dumbbell_bench_press'].record.weightKg === 14,
  'Setelah log 20 kg dihapus, Registry otomatis menghitung ulang ke log valid sebelumnya (14 kg)'
);
assert(
  effAfterPartialDel.resistanceMap['dumbbell_bench_press'].source === 'progressive_overload',
  'Sumber tetap progressive_overload karena masih ada 1 log tersisa'
);

// Anti-resurrection check: merging with stale remote snapshot must NOT bring po_del_bench_2 back
const staleRemoteSnapshot: UserProfile = JSON.parse(JSON.stringify(userWithForeignLog));
const mergedAfterDelete = mergeUserProfiles(deletePartial.user!, staleRemoteSnapshot);
assert(
  !(mergedAfterDelete.exercisePerformanceLogs?.['hyp-1-1'] || []).some((l) => l.id === 'po_del_bench_2'),
  'Tombstone deletedPerformanceLogIds mencegah log terhapus muncul kembali saat multi-device merge'
);
assert(
  getEffectiveCapabilities(mergedAfterDelete).resistanceMap['dumbbell_bench_press'].record.weightKg === 14,
  'Registry hasil merge tetap konsisten pada 14 kg'
);

// Delete final remaining bench log (14 kg) -> Registry reverts cleanly to Day 1 Baseline (10 kg)
const deleteLastBench = StorageService.deleteExercisePerformanceLog('hyp-1-1', 'po_del_bench_1');
assert(deleteLastBench.deleted === true && deleteLastBench.restoredFromBaseline === true, 'Penghapusan log terakhir mengembalikan status baseline Day 1');
assert(
  Array.isArray(deleteLastBench.user!.exercisePerformanceLogs?.['hyp-1-1']) &&
    deleteLastBench.user!.exercisePerformanceLogs!['hyp-1-1'].length === 0,
  'Array key exercisePerformanceLogs["hyp-1-1"] dipertahankan sebagai [] agar Firestore merge menimpa bersih'
);
const effAfterFullBenchDel = getEffectiveCapabilities(deleteLastBench.user!);
assert(
  effAfterFullBenchDel.resistanceMap['dumbbell_bench_press']?.record.weightKg === 10 &&
    effAfterFullBenchDel.resistanceMap['dumbbell_bench_press']?.source === 'initial_assessment',
  'Saat semua log PO Dumbbell Bench Press dihapus, Registry kembali ke baseline assessment awal (10 kg)'
);
assert(
  effAfterFullBenchDel.resistanceMap['dumbbell_goblet_squat']?.record.weightKg === 16,
  'Gerakan lain (Goblet Squat 16 kg) tetap utuh dan tidak terpengaruh penghapusan Dumbbell Bench Press'
);

// Delete goblet_squat log (exercise with NO Day 1 baseline) -> Registry entry cleared cleanly
const deleteGoblet = StorageService.deleteExercisePerformanceLog('goblet_squat', 'po_del_goblet_1');
assert(deleteGoblet.deleted === true, 'Log Goblet Squat berhasil dihapus');
assert(
  getEffectiveCapabilities(deleteGoblet.user!).resistanceMap['dumbbell_goblet_squat'] === undefined,
  'Gerakan tanpa baseline Day 1 dibersihkan dari Registry ketika seluruh log PO-nya dihapus'
);

// -------------------------------------------------------------
// SUITE 8: ANTI-DOUBLE-SUBMIT GUARD
// -------------------------------------------------------------
console.log('\n[Suite 8: Guard Anti Double-Submit]');

const nowDoubleSubmit = new Date().toISOString();
StorageService.recordExercisePerformance({
  id: 'po_double_1',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-13',
  recordedAt: nowDoubleSubmit,
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 15,
  formQuality: 'good',
  isValidated: true,
});
StorageService.recordExercisePerformance({
  id: 'po_double_2',
  userId: USER_ID,
  exerciseId: 'hyp-1-1',
  exerciseName: 'Dumbbell Bench Press',
  date: '2026-11-13',
  recordedAt: nowDoubleSubmit,
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 15,
  formQuality: 'good',
  isValidated: true,
});
const afterDoubleSubmit = StorageService.getCurrentUser()!;
assert(
  (afterDoubleSubmit.exercisePerformanceLogs?.['hyp-1-1'] || []).length === 1,
  'Anti-double-submit guard mencegah duplikasi log identik yang dikirim berulang dalam < 2 detik'
);

// -------------------------------------------------------------
// SUITE 9: GRAFIK KURVA PROGRES BERDASARKAN TANGGAL & FILTER RENTANG WAKTU
// -------------------------------------------------------------
console.log('\n[Suite 9: Grafik Kurva Progres (Urutan Kronologis, Disambiguasi Sesi Sama-Hari, Filter Waktu, Data Nyata)]');

const fixedRefNow = new Date('2026-11-13T18:00:00');
const chartTestLogs: ExercisePerformanceLog[] = [
  // Unsorted order on purpose, including two same-day sessions and older months
  {
    id: 'c_day_same_pm',
    userId: USER_ID,
    exerciseId: 'hyp-1-1',
    date: '2026-11-13',
    recordedAt: '2026-11-13T17:15:00',
    setsCompleted: 4,
    repsCompleted: 10,
    weightKg: 22.5,
    formQuality: 'good',
    isValidated: true,
  },
  {
    id: 'c_old_200d',
    userId: USER_ID,
    exerciseId: 'hyp-1-1',
    date: '2026-04-20',
    recordedAt: '2026-04-20T09:00:00',
    setsCompleted: 3,
    repsCompleted: 10,
    weightKg: 10,
    formQuality: 'good',
    isValidated: true,
  },
  {
    id: 'c_day_same_am',
    userId: USER_ID,
    exerciseId: 'hyp-1-1',
    date: '2026-11-13',
    recordedAt: '2026-11-13T07:30:00',
    setsCompleted: 3,
    repsCompleted: 12,
    weightKg: 20,
    formQuality: 'good',
    isValidated: true,
  },
  {
    id: 'c_25d_ago',
    userId: USER_ID,
    exerciseId: 'hyp-1-1',
    date: '2026-10-19',
    recordedAt: '2026-10-19T10:00:00',
    setsCompleted: 3,
    repsCompleted: 11,
    weightKg: 17.5,
    formQuality: 'good',
    isValidated: true,
  },
  {
    id: 'c_75d_ago',
    userId: USER_ID,
    exerciseId: 'hyp-1-1',
    date: '2026-08-30',
    recordedAt: '2026-08-30T10:00:00',
    setsCompleted: 3,
    repsCompleted: 10,
    weightKg: 15,
    formQuality: 'good',
    isValidated: true,
  },
];

// Check chronological oldest -> newest sorting & same-day HH:mm label
const allWeightPoints = buildProgressChartPoints(chartTestLogs, 'weight', 'all', {
  referenceDate: fixedRefNow,
  language: 'id',
});
assert(allWeightPoints.length === 5, 'Grafik mode "all" menampilkan seluruh 5 titik data aktual tanpa titik simulasi');
assert(
  allWeightPoints[0].id === 'c_old_200d' &&
    allWeightPoints[3].id === 'c_day_same_am' &&
    allWeightPoints[4].id === 'c_day_same_pm',
  'Titik grafik terurut kronologis dari paling lama (kiri) ke paling baru (kanan)'
);
assert(
  allWeightPoints[3].xShortLabel !== allWeightPoints[4].xShortLabel &&
    allWeightPoints[3].xShortLabel.includes('07:30') &&
    allWeightPoints[4].xShortLabel.includes('17:15'),
  'Dua sesi pada tanggal yang sama dipisahkan dengan jam lokal (07:30 vs 17:15)'
);

// Check metric values: weight, reps, volume (sets * reps * weight)
const volumePoints = buildProgressChartPoints(chartTestLogs, 'volume', '7d', {
  referenceDate: fixedRefNow,
  language: 'id',
});
assert(volumePoints.length === 2, 'Filter 7 hari menyaring tepat 2 sesi dalam 7 hari terakhir');
assert(volumePoints[0].value === 3 * 12 * 20, 'Volume sesi pagi dihitung tepat: 3 × 12 × 20 = 720 kg');
assert(volumePoints[1].value === 4 * 10 * 22.5, 'Volume sesi sore dihitung tepat: 4 × 10 × 22.5 = 900 kg');

const repPoints30d = buildProgressChartPoints(chartTestLogs, 'reps', '30d', {
  referenceDate: fixedRefNow,
  language: 'id',
});
assert(repPoints30d.length === 3 && repPoints30d[0].value === 11, 'Filter 30 hari & metrik repetisi berjalan tepat');

assert(
  filterPerformanceLogsByRange(chartTestLogs, '3m', fixedRefNow).length === 4 &&
    filterPerformanceLogsByRange(chartTestLogs, '6m', fixedRefNow).length === 4,
  'Filter 3 bulan & 6 bulan menyaring titik di luar rentang secara akurat'
);

const futureEmptyPoints = buildProgressChartPoints(
  [{ ...chartTestLogs[1] }], // Only 2026-04-20 log
  'weight',
  '7d',
  { referenceDate: fixedRefNow, language: 'id' }
);
assert(
  futureEmptyPoints.length === 0,
  'Filter rentang waktu tanpa catatan aktual mengembalikan [] (tidak membuat data palsu)'
);

// -------------------------------------------------------------
// SUITE 10: KONSISTENSI KATALOG GERAKAN PO <-> EXERCISE CAPABILITY REGISTRY
// -------------------------------------------------------------
console.log('\n[Suite 10: Konsistensi Katalog PO & Registry, Disambiguasi Variasi, Metrik & Audit Unmapped]');

const catalogReport = auditCatalogCapabilityCoverage(
  WORKOUT_PROGRAMS,
  SUBSTITUTION_EXERCISES,
  GYM_ASSESSMENT_EXERCISES
);
assert(
  ALL_CAPABILITY_EXERCISES.length === 65,
  `Registry memuat 65 definisi gerakan utama kanonis (aktual: ${ALL_CAPABILITY_EXERCISES.length})`
);
assert(
  catalogReport.unmappedSingleExercises.length === 0,
  `0 gerakan tunggal yang tidak terpetakan di seluruh WORKOUT_PROGRAMS, SUBSTITUTION_EXERCISES, & GYM_ASSESSMENT_EXERCISES (checked: ${catalogReport.totalChecked}, mapped: ${catalogReport.mappedCount})`
);
assert(
  catalogReport.flaggedSupersets.length === 0,
  `0 slot superset gabungan tersisa setelah audit (aktual: ${catalogReport.flaggedSupersets.length})`
);

// Verify 1:1 coverage for GYM_ASSESSMENT_EXERCISES without mismatch
const gymMismatches = GYM_ASSESSMENT_EXERCISES.filter((g) => {
  const m = resolveCapabilityMapping({
    exerciseId: g.id,
    exerciseName: g.name,
    equipment: g.equipmentType,
  });
  return !m || m.capabilityExerciseId !== g.id;
});
assert(
  gymMismatches.length === 0,
  `Seluruh ${GYM_ASSESSMENT_EXERCISES.length} GYM_ASSESSMENT_EXERCISES terpetakan 1:1 ke ID kanonis masing-masing di Registry`
);

// Verify distinct equipment & movement variations stay properly separated
assert(
  resolveCapabilityMapping({
    exerciseId: 'overhead_cable_triceps_extension',
    exerciseName: 'Overhead Cable Triceps Extension',
    equipment: 'Cable',
    weightKg: 20,
  })?.capabilityExerciseId === 'overhead_cable_triceps_extension' &&
    resolveCapabilityMapping({
      exerciseId: 'overhead_dumbbell_triceps_extension',
      exerciseName: 'Overhead Dumbbell Triceps Extension',
      equipment: 'Dumbbells',
      weightKg: 10,
    })?.capabilityExerciseId === 'overhead_dumbbell_triceps_extension' &&
    resolveCapabilityMapping({
      exerciseId: 'cable_triceps_pushdown',
      exerciseName: 'Cable Triceps Pushdown',
      equipment: 'Cable',
      weightKg: 25,
    })?.capabilityExerciseId === 'cable_triceps_pushdown',
  'Variasi Triceps Extension (Cable vs Dumbbell vs Pushdown) tetap terpisah sesuai alat & pola gerak'
);

assert(
  resolveCapabilityMapping({
    exerciseId: 'sub-barbell-deadlift',
    exerciseName: 'Barbell Conventional Deadlift',
    equipment: 'Barbell',
    weightKg: 100,
  })?.capabilityExerciseId === 'barbell_conventional_deadlift' &&
    resolveCapabilityMapping({
      exerciseId: 'sub-barbell-rdl',
      exerciseName: 'Barbell Romanian Deadlift',
      equipment: 'Barbell',
      weightKg: 80,
    })?.capabilityExerciseId === 'romanian_deadlift' &&
    resolveCapabilityMapping({
      exerciseId: 'sub-single-leg-rdl',
      exerciseName: 'Single-Leg Romanian Deadlift (Bodyweight)',
      equipment: 'Bodyweight',
    })?.capabilityExerciseId === 'bodyweight_rdl_hinge',
  'Conventional Deadlift vs Barbell RDL vs Single-Leg Bodyweight RDL tetap terpisah'
);

assert(
  resolveCapabilityMapping({
    exerciseId: 'machine_shoulder_press',
    exerciseName: 'Machine Shoulder Press',
    equipment: 'Mesin Gym',
    weightKg: 40,
  })?.capabilityExerciseId === 'machine_shoulder_press' &&
    resolveCapabilityMapping({
      exerciseId: 'sub-barbell-ohp',
      exerciseName: 'Seated Barbell Overhead Press',
      equipment: 'Barbell',
      weightKg: 35,
    })?.capabilityExerciseId === 'seated_shoulder_press' &&
    resolveCapabilityMapping({
      exerciseId: 'assisted_pull_up',
      exerciseName: 'Assisted Pull-Up Machine',
      equipment: 'Mesin Gym',
      weightKg: 25,
    })?.capabilityExerciseId === 'assisted_pull_up' &&
    resolveCapabilityMapping({
      exerciseId: 'pull_up',
      exerciseName: 'Strict Bodyweight Pull-Up',
      equipment: 'Pull-Up Bar',
    })?.capabilityExerciseId === 'pull_up',
  'Machine Shoulder Press vs Barbell OHP serta Assisted Pull-Up Machine vs Bodyweight Pull-Up tidak bercampur'
);

// Verify parenthetical descriptors in substitution names are NOT falsely flagged as supersets
assert(
  resolveCapabilityMapping({
    exerciseId: 'sub-diamond-pushup',
    exerciseName: 'Diamond Push-Up di Lantai (Fokus Triceps & Dada Tengah)',
    equipment: 'Matras / Lantai Rata',
  })?.capabilityExerciseId === 'push_up' &&
    resolveCapabilityMapping({
      exerciseId: 'sub-db-hammer-curls',
      exerciseName: 'Dumbbell Hammer Curls (Brachialis & Lengan Bawah)',
      equipment: 'Dumbbells',
      weightKg: 10,
    })?.capabilityExerciseId === 'hammer_curl',
  'Keterangan dalam tanda kurung tidak dianggap sebagai superset gabungan'
);

// Verify metric integrity & audit flagging end-to-end via StorageService
const auditSuiteUser: UserProfile = JSON.parse(JSON.stringify(initialUser));
StorageService.saveCurrentUser(auditSuiteUser);

// 1) Time-based bodyweight drill (mountain_climbers) — no weight required, uses durationSeconds
StorageService.recordExercisePerformance({
  id: 'po_metric_mc_1',
  userId: USER_ID,
  exerciseId: 'fl-2-5',
  exerciseName: 'Mountain Climbers',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 45,
  durationSeconds: 45,
  weightKg: 0,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'mapped',
});

// 2) Rep/cycle main bodyweight drill without weight (glute_bridge) + confirm wall_angels stays excluded from PO sync
StorageService.recordExercisePerformance({
  id: 'po_metric_gb_1',
  userId: USER_ID,
  exerciseId: 'sub-glute-bridge',
  exerciseName: 'Glute Bridge di Matras',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:05:00.000Z',
  setsCompleted: 3,
  repsCompleted: 15,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'mapped',
});

StorageService.recordExercisePerformance({
  id: 'po_metric_wa_1',
  userId: USER_ID,
  exerciseId: 'mob-wall-angels',
  exerciseName: 'Wall Angels & Scapular Slide',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:06:00.000Z',
  setsCompleted: 2,
  repsCompleted: 12,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'audit_required',
});

// 3) Bodyweight weighted core drill (weighted_crunch) with optional load
StorageService.recordExercisePerformance({
  id: 'po_metric_wc_1',
  userId: USER_ID,
  exerciseId: 'core-weighted-crunch',
  exerciseName: 'Weighted Cable/Dumbbell Crunch',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:10:00.000Z',
  setsCompleted: 3,
  repsCompleted: 15,
  weightKg: 10,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'mapped',
});

// 4) Unmappable superset & custom movement -> flagged for audit, NOT merged blindly
StorageService.recordExercisePerformance({
  id: 'po_audit_superset_1',
  userId: USER_ID,
  exerciseId: 'hyp-1-4',
  exerciseName: 'Cable Lateral Raise & Bent-Over Lateral Raise',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:15:00.000Z',
  setsCompleted: 3,
  repsCompleted: 12,
  weightKg: 7.5,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'audit_required',
  capabilityAuditReason: classifyUnmappedExerciseReason('Cable Lateral Raise & Bent-Over Lateral Raise'),
});

StorageService.recordExercisePerformance({
  id: 'po_audit_custom_1',
  userId: USER_ID,
  exerciseId: 'custom-unknown-xyz',
  exerciseName: 'Gerakan Custom Eksperimental',
  date: '2026-11-14',
  recordedAt: '2026-11-14T08:20:00.000Z',
  setsCompleted: 3,
  repsCompleted: 10,
  weightKg: 12,
  formQuality: 'good',
  isValidated: true,
  capabilitySyncStatus: 'audit_required',
  capabilityAuditReason: classifyUnmappedExerciseReason('Gerakan Custom Eksperimental'),
});

const afterCatalogSync = StorageService.getCurrentUser()!;
const effCatalog = getEffectiveCapabilities(afterCatalogSync);
assert(
  effCatalog.bodyweightMap['mountain_climbers']?.record.durationSeconds === 45 &&
    effCatalog.bodyweightMap['mountain_climbers']?.record.reps === undefined,
  'Mountain Climbers tersinkronisasi memakai metrik durasi (45 detik) tanpa dipaksa beban kg'
);
assert(
  effCatalog.bodyweightMap['glute_bridge']?.record.reps === 15 &&
    effCatalog.bodyweightMap['glute_bridge']?.record.workingWeightKg === undefined &&
    effCatalog.bodyweightMap['wall_angels'] === undefined,
  'Glute Bridge tersinkronisasi memakai metrik repetisi tanpa beban paksa, sementara Wall Angels tetap terisolasi dari Main Registry'
);
assert(
  effCatalog.bodyweightMap['weighted_crunch']?.record.reps === 15 &&
    effCatalog.bodyweightMap['weighted_crunch']?.record.workingWeightKg === 10,
  'Weighted Crunch menjaga repetisi (15) sekaligus opsional beban kerja (10 kg)'
);

const auditQueue = getUnmappedPerformanceLogsForAudit(afterCatalogSync);
assert(
  auditQueue.length === 3 &&
    auditQueue.some((a) => a.exerciseId === 'hyp-1-4' && a.reason === 'combined_superset') &&
    auditQueue.some((a) => a.exerciseId === 'custom-unknown-xyz' && a.reason === 'unrecognized_exercise') &&
    auditQueue.some((a) => a.exerciseId === 'mob-wall-angels'),
  'getUnmappedPerformanceLogsForAudit menandai superset gabungan, gerakan tak dikenal, & mobilitas terpisah tanpa menggabungkannya ke Main Registry'
);
assert(
  effCatalog.resistanceMap['cable_lateral_raise'] === undefined,
  'Superset Cable Lateral Raise & Bent-Over Lateral Raise tidak dipaksa masuk ke kartu Cable Lateral Raise'
);

// -------------------------------------------------------------
// SUITE 11: SINGLE SOURCE OF TRUTH PO CATALOG, MULTI-MODE & BASELINE ISOLATION
// -------------------------------------------------------------
console.log('\n[Suite 11: Single Source of Truth PO Catalog, Multi-Mode (Reps/Duration/OptionalLoad), & Day 1 Baseline Isolation]');

// 1) Verify every Registry exercise & Day 1 Assessment exercise is exposed by getProgressiveOverloadCatalog
const activeProgramCalisthenics = WORKOUT_PROGRAMS[0];
const freshBaselineUser: UserProfile = JSON.parse(JSON.stringify(initialUser));
// Remove seeded logs so initial state mirrors Day 1 Assessment right after onboarding
freshBaselineUser.exercisePerformanceLogs = {};
if (freshBaselineUser.latestFitnessAssessment) {
  freshBaselineUser.latestFitnessAssessment.dumbbellRecords = [
    {
      id: 'dumbbell_bench_press',
      exerciseName: 'Dumbbell Bench Press',
      weightKg: 10,
      reps: 10,
      sets: 3,
      loadType: 'per_dumbbell',
      measuredDate: '2026-10-01',
      source: 'initial_assessment',
      capabilityExerciseId: 'dumbbell_bench_press',
    },
  ];
}
StorageService.saveCurrentUser(freshBaselineUser);

assert(
  Object.keys(StorageService.getCurrentUser()!.exercisePerformanceLogs || {}).length === 0,
  'Baseline Assessment Day 1 tidak menciptakan catatan Progressive Overload palsu'
);

const ssotCatalog = getProgressiveOverloadCatalog(
  StorageService.getCurrentUser()!,
  activeProgramCalisthenics
);
const catalogCapIds = new Set(ssotCatalog.filter((c) => !c.isSupersetOrCustom).map((c) => c.id));
assert(
  ALL_CAPABILITY_EXERCISES.every((def) => catalogCapIds.has(def.id)),
  `Seluruh ${ALL_CAPABILITY_EXERCISES.length} gerakan Registry (Bodyweight, Dumbbell, Gym/Machines) tersedia di katalog Progressive Overload`
);
assert(
  ['push_up', 'pull_up', 'bodyweight_squat', 'plank'].every((id) => catalogCapIds.has(id)),
  'Seluruh gerakan Assessment Day 1 (Push-Up, Pull-Up, Squat, Plank) tersedia di Progressive Overload'
);
assert(
  GYM_ASSESSMENT_EXERCISES.length === 44 &&
    GYM_ASSESSMENT_EXERCISES.every((g) => catalogCapIds.has(g.capabilityExerciseId || g.id)),
  `Seluruh ${GYM_ASSESSMENT_EXERCISES.length} gerakan Assessment Dumbbell & Gym tersedia di Progressive Overload`
);

// 2) Verify measurement modes per exercise characteristics
assert(
  getCapabilityMeasurementMode(CAPABILITY_BY_ID['push_up']) === 'reps' &&
    getCapabilityMeasurementMode(CAPABILITY_BY_ID['plank']) === 'duration' &&
    getCapabilityMeasurementMode(CAPABILITY_BY_ID['pull_up']) === 'bodyweight_optional_load' &&
    getCapabilityMeasurementMode(CAPABILITY_BY_ID['assisted_pull_up']) === 'assisted_load_reps' &&
    getCapabilityMeasurementMode(CAPABILITY_BY_ID['dumbbell_bench_press']) === 'load_reps',
  'Measurement mode terklasifikasi tepat (reps, duration, bodyweight_optional_load, assisted_load_reps, load_reps)'
);

// 3) Multi-mode logging: Push-Up (reps only, no kg), Plank (durationSeconds), Pull-Up (bodyweight -> optional load)
StorageService.recordExercisePerformance({
  id: 'ssot_pushup_new',
  userId: USER_ID,
  exerciseId: 'cal-1-1', // Simulate workout program slot ID
  exerciseName: 'Push-Up',
  capabilityExerciseId: 'push_up',
  date: '2026-11-12',
  recordedAt: '2026-11-12T09:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 18,
  formQuality: 'good',
  isValidated: true,
});
// Log an OLDER session with higher PR (25 reps on 2026-11-01) — Registry must stay at newest (18 reps on 2026-11-12)
StorageService.recordExercisePerformance({
  id: 'ssot_pushup_old_pr',
  userId: USER_ID,
  exerciseId: 'push_up',
  exerciseName: 'Push-Up',
  capabilityExerciseId: 'push_up',
  date: '2026-11-01',
  recordedAt: '2026-11-01T09:00:00.000Z',
  setsCompleted: 3,
  repsCompleted: 25,
  formQuality: 'good',
  isValidated: true,
});

StorageService.recordExercisePerformance({
  id: 'ssot_plank_1',
  userId: USER_ID,
  exerciseId: 'plank',
  exerciseName: 'Plank',
  capabilityExerciseId: 'plank',
  date: '2026-11-12',
  recordedAt: '2026-11-12T09:05:00.000Z',
  setsCompleted: 3,
  repsCompleted: 60,
  durationSeconds: 60,
  formQuality: 'good',
  isValidated: true,
});

StorageService.recordExercisePerformance({
  id: 'ssot_pullup_opt',
  userId: USER_ID,
  exerciseId: 'pull_up',
  exerciseName: 'Pull-Up',
  capabilityExerciseId: 'pull_up',
  date: '2026-11-12',
  recordedAt: '2026-11-12T09:10:00.000Z',
  setsCompleted: 3,
  repsCompleted: 8,
  weightKg: 5,
  loadType: 'total_both',
  formQuality: 'good',
  isValidated: true,
});

const afterSsotLogs = StorageService.getCurrentUser()!;
const effSsot = getEffectiveCapabilities(afterSsotLogs);

assert(
  effSsot.bodyweightMap['push_up']?.record.reps === 18 &&
    effSsot.bodyweightMap['push_up']?.baseline?.reps === 12,
  'Sinkronisasi mengikuti catatan terbaru berdasarkan tanggal (18 reps), bukan PR lama (25 reps), sambil menjaga baseline Day 1 (12 reps)'
);
assert(
  effSsot.bodyweightMap['plank']?.record.durationSeconds === 60 &&
    effSsot.bodyweightMap['plank']?.baseline?.durationSeconds === 35,
  'Plank memakai durasi detik (60 dtk) sambil mempertahankan baseline Day 1 (35 dtk)'
);
assert(
  effSsot.bodyweightMap['pull_up']?.record.reps === 8 &&
    effSsot.bodyweightMap['pull_up']?.record.workingWeightKg === 5,
  'Pull-Up mendukung beban tambahan opsional (8 reps + 5 kg)'
);

// 4) Chart calculation check for non-weight modes (no "0 kg" volume)
const pushupVolumePts = buildProgressChartPoints(
  [
    {
      id: 'pt_pu_1',
      exerciseId: 'push_up',
      exerciseName: 'Push-Up',
      date: '2026-11-12',
      recordedAt: '2026-11-12T09:00:00.000Z',
      setsCompleted: 3,
      repsCompleted: 18,
      formQuality: 'good',
      isValidated: true,
    },
  ],
  'volume',
  'all',
  { measurementMode: 'reps', language: 'id' }
);
const plankVolumePts = buildProgressChartPoints(
  [
    {
      id: 'pt_pl_1',
      exerciseId: 'plank',
      exerciseName: 'Plank',
      date: '2026-11-12',
      recordedAt: '2026-11-12T09:05:00.000Z',
      setsCompleted: 3,
      repsCompleted: 60,
      durationSeconds: 60,
      formQuality: 'good',
      isValidated: true,
    },
  ],
  'volume',
  'all',
  { measurementMode: 'duration', isTimeBased: true, language: 'id' }
);
assert(
  pushupVolumePts[0].value === 54 && pushupVolumePts[0].unitLabel === 'reps',
  'Grafik volume Push-Up menghitung 3 × 18 = 54 reps (bukan 0 kg)'
);
assert(
  plankVolumePts[0].value === 180 && plankVolumePts[0].unitLabel === 'dtk',
  'Grafik volume Plank menghitung 3 × 60 = 180 dtk (bukan 0 kg)'
);

// 5) Cross-bucket deletion check: delete 'ssot_pushup_new' (stored in 'cal-1-1') via canonical ID 'push_up', then delete 'ssot_pushup_old_pr' -> revert to baseline 12
const delStep1 = StorageService.deleteExercisePerformanceLog('push_up', 'ssot_pushup_new');
assert(
  delStep1.deleted &&
    getEffectiveCapabilities(delStep1.user!).bodyweightMap['push_up']?.record.reps === 25,
  'Hapus log dari bucket program slot (cal-1-1) via canonical ID berhasil & merekalkulasi ke log valid tersisa (25 reps)'
);
const delStep2 = StorageService.deleteExercisePerformanceLog('push_up', 'ssot_pushup_old_pr');
assert(
  delStep2.deleted &&
    delStep2.restoredFromBaseline &&
    getEffectiveCapabilities(delStep2.user!).bodyweightMap['push_up']?.record.reps === 12,
  'Setelah seluruh log PO Push-Up dihapus, Registry otomatis kembali ke baseline Assessment Day 1 (12 reps)'
);

console.log('\n========================================');
console.log('🎉 SEMUA PENGUJIAN INTEGRASI REGISTRY, DELETE LOG, GRAFIK & KONSISTENSI KATALOG BERHASIL (100% PASSED)!');
console.log('========================================');
process.exit(0);
