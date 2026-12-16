import {
  getUserEquippedTools,
  resolveDumbbellLoad,
  adaptProgramToUser,
  getProgramById,
  generateDataFlowDiagnosticReport,
} from './programEngine';
import { StorageService } from './storageService';
import { UserProfile, UserAssessment, Exercise } from '../types';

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

let passed = 0;
let failed = 0;

function assert(condition: boolean | undefined | null, message: string) {
  if (Boolean(condition)) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  }
}

console.log('--- STARTING DUMBBELL FEATURE & INTEGRATION VERIFICATION TESTS ---');

// ============================================================
// TEST SUITE 1: USER DOES NOT OWN DUMBBELLS (hasDumbbells === false)
// ============================================================
console.log('\n[Suite 1: Pengguna Tanpa Dumbbell]');

const noDbAssessment: UserAssessment = {
  goal: 'general_wellness',
  level: 'beginner',
  equipment: 'bodyweight_only',
  daysPerWeek: 3,
  preferredDuration: '30_45_min',
  physicalLimitation: 'none',
  hasDumbbells: false,
};

const userNoDb: UserProfile = {
  id: 'user-no-db',
  name: 'Tanpa Dumbbell',
  email: 'nodb@test.com',
  createdAt: new Date().toISOString(),
  assessment: noDbAssessment,
  activeProgramId: 'home_dumbbells_build',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '',
  streakDays: 1,
  lastActiveDate: '',
};

const toolsNoDb = getUserEquippedTools(noDbAssessment, userNoDb);
assert(!toolsNoDb.includes('dumbbells'), 'getUserEquippedTools tidak memuat dumbbells ketika hasDumbbells=false');

const loadNoDb = resolveDumbbellLoad('Dumbbell Bench Press', 14, noDbAssessment, toolsNoDb);
assert(loadNoDb === null, 'resolveDumbbellLoad mengembalikan null ketika dumbbell tidak dimiliki');

const programNoDb = getProgramById('home_dumbbells_build');
if (programNoDb) {
  const result = adaptProgramToUser(programNoDb, userNoDb);
  const day1Ex = result.adaptedProgram.schedule[0].exercises;
  
  // All exercises in Day 1 must NOT require dumbbells
  const hasDumbbellRequired = day1Ex.some((e: Exercise) => e.requiredEquipment?.includes('dumbbells'));
  assert(!hasDumbbellRequired, 'Semua latihan otomatis dialihkan ke alternatif non-dumbbell');

  const diag = generateDataFlowDiagnosticReport(userNoDb, result.adaptedProgram);
  assert(diag.hasDumbbells === false, 'Diagnostic report mencatat hasDumbbells=false');
  assert(diag.dumbbellsReceivedByGenerator === false, 'Generator memastikan dumbbell tidak terdaftar');
  assert(diag.dumbbellStatusDescription.includes('Tidak Terdaftar'), 'Deskripsi diagnostik menjelaskan ketiadaan dumbbell');
}

// ============================================================
// TEST SUITE 2: FIXED / NON-ADJUSTABLE DUMBBELLS
// ============================================================
console.log('\n[Suite 2: Fixed Dumbbells (Sesuai Berat Tersedia)]');

// Scenario 2A: Standar 10 kg
const fixed10Assessment: UserAssessment = {
  goal: 'muscle_building',
  level: 'intermediate',
  equipment: 'home_dumbbells',
  daysPerWeek: 4,
  preferredDuration: '45_60_min',
  physicalLimitation: 'none',
  hasDumbbells: true,
  dumbbellType: 'fixed',
  dumbbellFixedWeightKg: 10,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'fixed',
    fixedWeightKg: 10,
  },
};

const userFixed10: UserProfile = {
  id: 'user-fixed-10',
  name: 'Fixed 10kg',
  email: 'fixed10@test.com',
  createdAt: new Date().toISOString(),
  assessment: fixed10Assessment,
  activeProgramId: 'home_dumbbells_build',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '',
  streakDays: 1,
  lastActiveDate: '',
};

const toolsFixed10 = getUserEquippedTools(fixed10Assessment, userFixed10);
assert(toolsFixed10.includes('dumbbells'), 'getUserEquippedTools menyertakan dumbbells ketika hasDumbbells=true');

const loadFixed10 = resolveDumbbellLoad('Dumbbell Floor Press', 12, fixed10Assessment, toolsFixed10);
assert(loadFixed10 !== null, 'resolveDumbbellLoad menghasilkan resep untuk fixed dumbbell');
assert(loadFixed10?.workingWeightKg === 10, 'Beban tepat 10 kg per dumbbell sesuai unit yang dimiliki');
assert(loadFixed10?.nextSessionRule?.includes('fixed'), 'Progresi sesi berikutnya tidak meminta tambah plat beban');

// Scenario 2B: Lighter Fixed Dumbbell (e.g. 5 kg saat target 14 kg)
const fixed5Assessment: UserAssessment = {
  ...fixed10Assessment,
  dumbbellFixedWeightKg: 5,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'fixed',
    fixedWeightKg: 5,
  },
};
const loadFixed5 = resolveDumbbellLoad('Dumbbell Bench Press', 14, fixed5Assessment, toolsFixed10);
assert(loadFixed5?.workingWeightKg === 5, 'Beban tetap 5 kg meskipun target ideal 14 kg');
assert(loadFixed5?.repsAdjustment?.includes('12-16 repetisi'), 'Repetisi ditingkatkan (12-16 reps) untuk mengompensasi beban ringan');
assert(loadFixed5?.coachingCue?.includes('tempo eksentrik lambat'), 'Coaching cue memberikan instruksi perlambatan tempo eksentrik');

// Scenario 2C: Heavier Fixed Dumbbell (e.g. 20 kg saat target 8 kg)
const fixed20Assessment: UserAssessment = {
  ...fixed10Assessment,
  dumbbellFixedWeightKg: 20,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'fixed',
    fixedWeightKg: 20,
  },
};
const loadFixed20 = resolveDumbbellLoad('Dumbbell Lateral Raise', 8, fixed20Assessment, toolsFixed10);
assert(loadFixed20?.workingWeightKg === 20, 'Beban tetap 20 kg sesuai kepemilikan');
assert(loadFixed20?.repsAdjustment?.includes('5-8 repetisi'), 'Repetisi disesuaikan ke 5-8 reps terkontrol untuk melindungi sendi');

// Scenario 2D: Asymmetric Weights (Kiri 8 kg, Kanan 10 kg)
const fixedAsymAssessment: UserAssessment = {
  ...fixed10Assessment,
  dumbbellHasDifferentWeights: true,
  dumbbellWeightLeftKg: 8,
  dumbbellWeightRightKg: 10,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'fixed',
    hasDifferentWeights: true,
    leftWeightKg: 8,
    rightWeightKg: 10,
  },
};
const loadFixedAsym = resolveDumbbellLoad('Dumbbell Row', 12, fixedAsymAssessment, toolsFixed10);
assert(loadFixedAsym?.workingWeightKg === 8, 'Beban utama simetris menggunakan sisi terkecil (8 kg)');
assert(loadFixedAsym?.coachingCue?.includes('Asimetris'), 'Coaching cue menginformasikan berat dumbbell kiri 8 kg & kanan 10 kg');

// ============================================================
// TEST SUITE 3: ADJUSTABLE DUMBBELLS (RENTANG MIN - MAX & STEP)
// ============================================================
console.log('\n[Suite 3: Adjustable Dumbbells (Min/Max & Clamp)]');

const adjAssessment: UserAssessment = {
  goal: 'muscle_building',
  level: 'intermediate',
  equipment: 'home_dumbbells',
  daysPerWeek: 4,
  preferredDuration: '45_60_min',
  physicalLimitation: 'none',
  hasDumbbells: true,
  dumbbellType: 'adjustable',
  dumbbellMinWeightKg: 2,
  dumbbellMaxWeightKg: 20,
  dumbbellStepKg: 2,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'adjustable',
    minWeightKg: 2,
    maxWeightKg: 20,
    weightStepKg: 2,
  },
};

const userAdj: UserProfile = {
  id: 'user-adj',
  name: 'Adjustable User',
  email: 'adj@test.com',
  createdAt: new Date().toISOString(),
  assessment: adjAssessment,
  activeProgramId: 'home_dumbbells_build',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '',
  streakDays: 1,
  lastActiveDate: '',
};

// Target below min (e.g. 1 kg) -> must clamp to min 2 kg
const loadClampMin = resolveDumbbellLoad('Dumbbell Fly', 1, adjAssessment, ['dumbbells']);
assert(loadClampMin?.workingWeightKg === 2, 'Beban tidak boleh di bawah minimum (clamp ke 2 kg)');

// Target above max (e.g. 26 kg) -> must clamp to max 20 kg
const loadClampMax = resolveDumbbellLoad('Dumbbell Deadlift', 26, adjAssessment, ['dumbbells']);
assert(loadClampMax?.workingWeightKg === 20, 'Beban tidak boleh melebihi maksimum (clamp ke 20 kg)');

// Target in between with step 2 kg (e.g. 11 kg -> round to nearest step: 10 or 12 kg)
const loadStep = resolveDumbbellLoad('Dumbbell Row', 11, adjAssessment, ['dumbbells']);
assert(loadStep?.workingWeightKg === 10 || loadStep?.workingWeightKg === 12, 'Beban diselaraskan dengan step 2 kg');

// Harder variation when at max capacity
const loadAtMax = resolveDumbbellLoad('Heavy Row', 20, adjAssessment, ['dumbbells']);
assert(loadAtMax?.harderVariation?.includes('Tempo'), 'Ketika batas maksimum 20 kg tercapai, progresi beralih ke tempo/isometrik');

// ============================================================
// TEST SUITE 4: STORAGE & ASSESSMENT RETAKE CONSISTENCY
// ============================================================
console.log('\n[Suite 4: Penyimpanan & Retake Konsistensi]');

const storage = StorageService;
storage.saveCurrentUser(userAdj);
const retrieved = storage.getCurrentUser();
assert(retrieved?.assessment?.dumbbellType === 'adjustable', 'Tipe adjustable tersimpan di profil storage');
assert(retrieved?.assessment?.dumbbellMinWeightKg === 2, 'Min weight tersimpan di profil');
assert(retrieved?.assessment?.dumbbellMaxWeightKg === 20, 'Max weight tersimpan di profil');
assert(retrieved?.assessment?.dumbbellStepKg === 2, 'Step tersimpan di profil');
assert(retrieved?.assessment?.dumbbellConfig?.dumbbellType === 'adjustable', 'DumbbellConfig konsisten saat diambil kembali');

console.log('\n========================================');
console.log(`TEST SUMMARY: ${passed} / ${passed + failed} PASSED`);
if (failed === 0) {
  console.log('🎉 ALL DUMBBELL INTEGRATION TESTS PASSED ACCURATELY!');
} else {
  console.error(`⚠️ ${failed} TESTS FAILED.`);
  process.exit(1);
}
