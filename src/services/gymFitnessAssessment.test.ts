// -------------------------------------------------------------
// EazyFit Gym & Dumbbell Assessment Expansion Tests
// Tests the physical fitness assessment expansion for Full Gym users,
// equipment-based movement filtering, load formats, and data storage.
// -------------------------------------------------------------

import {
  GYM_ASSESSMENT_CATEGORIES,
  GYM_ASSESSMENT_EXERCISES,
  getAvailableGymExercises,
  formatLoadDisplay,
} from '../data/gymAssessmentExercises';
import { StorageService } from './storageService';
import { FitnessAssessmentSession, UserProfile, DumbbellExerciseRecord } from '../types';

// Mock localStorage in Node environment if not present
if (typeof localStorage === 'undefined' || !localStorage.getItem) {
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
      for (const k of Object.keys(store)) delete store[k];
    },
  };
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${msg}`);
    failed++;
  }
}

console.log('\n--- MULAI PENGUJIAN PERLUASAN ASSESSMENT KEMAMPUAN FISIK GYM & ALAT ---');

// ============================================================================
// SUITE 1: Perluasan Daftar Gerakan Berdasarkan Kelompok Otot & Pola Gerak
// ============================================================================
console.log('\n[Suite 1: Kelompok Otot & Pola Gerak Gym Assessment]');

// A. Dada (Chest)
const chestExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'chest');
assert(chestExercises.length >= 5, `Daftar dada memiliki ${chestExercises.length} gerakan (minimal 5)`);
assert(chestExercises.some((e) => e.name === 'Barbell Bench Press'), 'Memiliki Barbell Bench Press');
assert(chestExercises.some((e) => e.name === 'Incline Bench Press'), 'Memiliki Incline Bench Press');
assert(chestExercises.some((e) => e.name === 'Dumbbell Bench Press'), 'Memiliki Dumbbell Bench Press');
assert(chestExercises.some((e) => e.name === 'Machine Chest Press'), 'Memiliki Machine Chest Press');
assert(chestExercises.some((e) => e.name === 'Pec Deck / Machine Chest Fly'), 'Memiliki Pec Deck / Machine Chest Fly');

// B. Bahu (Shoulders)
const shoulderExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'shoulders');
assert(shoulderExercises.length >= 5, `Daftar bahu memiliki ${shoulderExercises.length} gerakan (minimal 5)`);
assert(shoulderExercises.some((e) => e.name === 'Seated Shoulder Press'), 'Memiliki Seated Shoulder Press');
assert(shoulderExercises.some((e) => e.name === 'Machine Shoulder Press'), 'Memiliki Machine Shoulder Press');
assert(shoulderExercises.some((e) => e.name === 'Dumbbell Shoulder Press'), 'Memiliki Dumbbell Shoulder Press');
assert(shoulderExercises.some((e) => e.name === 'Dumbbell Lateral Raise'), 'Memiliki Dumbbell Lateral Raise');
assert(shoulderExercises.some((e) => e.name === 'Cable Lateral Raise'), 'Memiliki Cable Lateral Raise');

// C. Trisep (Triceps)
const tricepsExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'triceps');
assert(tricepsExercises.length >= 2, `Daftar trisep memiliki ${tricepsExercises.length} gerakan`);
assert(tricepsExercises.some((e) => e.name === 'Cable Triceps Pushdown'), 'Memiliki Cable Triceps Pushdown');
assert(tricepsExercises.some((e) => e.name === 'Overhead Cable Triceps Extension'), 'Memiliki Overhead Cable Triceps Extension');

// D. Punggung (Back)
const backExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'back');
assert(backExercises.length >= 7, `Daftar punggung memiliki ${backExercises.length} gerakan (minimal 7)`);
assert(backExercises.some((e) => e.name === 'Lat Pulldown'), 'Memiliki Lat Pulldown');
assert(backExercises.some((e) => e.name === 'Seated Cable Row'), 'Memiliki Seated Cable Row');
assert(backExercises.some((e) => e.name === 'Barbell Row'), 'Memiliki Barbell Row');
assert(backExercises.some((e) => e.name === 'One-Arm Dumbbell Row'), 'Memiliki One-Arm Dumbbell Row');
assert(backExercises.some((e) => e.name === 'Chest-Supported Row'), 'Memiliki Chest-Supported Row');
assert(backExercises.some((e) => e.name === 'Pull-Up'), 'Memiliki Pull-Up');
assert(backExercises.some((e) => e.name === 'Assisted Pull-Up'), 'Memiliki Assisted Pull-Up');

// E. Bisep (Biceps)
const bicepsExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'biceps');
assert(bicepsExercises.length >= 5, `Daftar bisep memiliki ${bicepsExercises.length} gerakan (minimal 5)`);
assert(bicepsExercises.some((e) => e.name === 'Barbell / EZ-Bar Biceps Curl'), 'Memiliki Barbell / EZ-Bar Biceps Curl');
assert(bicepsExercises.some((e) => e.name === 'Dumbbell Biceps Curl'), 'Memiliki Dumbbell Biceps Curl');
assert(bicepsExercises.some((e) => e.name === 'Hammer Curl'), 'Memiliki Hammer Curl');
assert(bicepsExercises.some((e) => e.name === 'Preacher Curl'), 'Memiliki Preacher Curl');
assert(bicepsExercises.some((e) => e.name === 'Cable Biceps Curl'), 'Memiliki Cable Biceps Curl');

// F. Kaki (Legs)
const legsExercises = GYM_ASSESSMENT_EXERCISES.filter((e) => e.category === 'legs');
assert(legsExercises.length >= 6, `Daftar kaki memiliki ${legsExercises.length} gerakan (minimal 6)`);
assert(legsExercises.some((e) => e.name === 'Barbell Back Squat'), 'Memiliki Barbell Back Squat');
assert(legsExercises.some((e) => e.name === 'Leg Press'), 'Memiliki Leg Press');
assert(legsExercises.some((e) => e.name === 'Leg Extension'), 'Memiliki Leg Extension');
assert(legsExercises.some((e) => e.name === 'Seated Leg Curl'), 'Memiliki Seated Leg Curl');
assert(legsExercises.some((e) => e.name === 'Romanian Deadlift'), 'Memiliki Romanian Deadlift');
assert(legsExercises.some((e) => e.name === 'Standing Calf Raise'), 'Memiliki Standing Calf Raise');

// ============================================================================
// SUITE 2: Filter Gerakan Berdasarkan Peralatan Pengguna
// ============================================================================
console.log('\n[Suite 2: Filter Gerakan Berdasarkan Peralatan]');

// Case A: Full Gym Access
const fullGymExercises = getAvailableGymExercises('full_gym');
assert(
  fullGymExercises.length === GYM_ASSESSMENT_EXERCISES.length,
  `Pengguna gym lengkap mendapatkan semua gerakan (${fullGymExercises.length} gerakan)`
);
assert(fullGymExercises.some((e) => e.equipmentType === 'machine'), 'Gym lengkap menyertakan gerakan mesin');
assert(fullGymExercises.some((e) => e.equipmentType === 'cable'), 'Gym lengkap menyertakan gerakan kabel');
assert(fullGymExercises.some((e) => e.equipmentType === 'barbell'), 'Gym lengkap menyertakan gerakan barbell');
assert(fullGymExercises.some((e) => e.equipmentType === 'dumbbell'), 'Gym lengkap menyertakan gerakan dumbbell');

// Case B: Home Dumbbells Only (No Gym, No Barbell, No Cable, No Machine)
const homeDbExercises = getAvailableGymExercises('home_dumbbells', { hasDumbbells: true });
assert(
  homeDbExercises.every((e) => e.equipmentType === 'dumbbell' || e.equipmentType === 'bodyweight'),
  'Pengguna dumbbell di rumah TIDAK melihat gerakan mesin, kabel, atau barbell'
);
assert(
  !homeDbExercises.some((e) => e.name === 'Leg Press'),
  'Pengguna dumbbell di rumah tidak melihat Leg Press'
);
assert(
  !homeDbExercises.some((e) => e.name === 'Lat Pulldown'),
  'Pengguna dumbbell di rumah tidak melihat Lat Pulldown'
);
assert(
  !homeDbExercises.some((e) => e.name === 'Barbell Back Squat'),
  'Pengguna dumbbell di rumah tidak melihat Barbell Back Squat'
);
assert(
  homeDbExercises.some((e) => e.name === 'Dumbbell Biceps Curl'),
  'Pengguna dumbbell di rumah melihat Dumbbell Biceps Curl'
);
assert(
  homeDbExercises.some((e) => e.name === 'Dumbbell Shoulder Press'),
  'Pengguna dumbbell di rumah melihat Dumbbell Shoulder Press'
);

// Case C: Bodyweight Only
const bodyweightExercises = getAvailableGymExercises('bodyweight_only', {
  hasDumbbells: false,
  hasBarbell: false,
  hasPullUpBarAccess: false,
});
assert(
  bodyweightExercises.length === 0 || bodyweightExercises.every((e) => e.equipmentType === 'bodyweight'),
  'Pengguna bodyweight murni tidak melihat gerakan beban berbeban'
);
assert(
  !bodyweightExercises.some((e) => e.equipmentType === 'machine' || e.equipmentType === 'cable' || e.equipmentType === 'barbell' || e.equipmentType === 'dumbbell'),
  'Tidak ada mesin, kabel, barbell, atau dumbbell untuk bodyweight_only'
);

// If bodyweight user has pull-up bar:
const bwWithPullUp = getAvailableGymExercises('bodyweight_only', {
  hasDumbbells: false,
  hasPullUpBarAccess: true,
});
assert(bwWithPullUp.some((e) => e.name === 'Pull-Up'), 'Bodyweight dengan palang pull-up melihat gerakan Pull-Up');

// ============================================================================
// SUITE 3: Format Pencatatan Sesuai Gerakan
// ============================================================================
console.log('\n[Suite 3: Format Pencatatan Sesuai Gerakan]');

// Format load labels
assert(
  formatLoadDisplay('barbell_total', 60) === '60 kg (total barbell)',
  'Format barbell_total menampilkan (total barbell)'
);
assert(
  formatLoadDisplay('per_dumbbell', 10) === '10 kg (per dumbbell)',
  'Format per_dumbbell menampilkan (per dumbbell)'
);
assert(
  formatLoadDisplay('total_both', 20) === '20 kg (total kedua dumbbell)',
  'Format total_both menampilkan (total kedua dumbbell)'
);
assert(
  formatLoadDisplay('machine_stack', 45) === '45 kg (pin mesin)',
  'Format machine_stack menampilkan (pin mesin)'
);
assert(
  formatLoadDisplay('cable_stack', 35) === '35 kg (pin kabel)',
  'Format cable_stack menampilkan (pin kabel)'
);
assert(
  formatLoadDisplay('bodyweight_plus_assist', 20) === 'Bantuan 20 kg (counterweight)',
  'Format bodyweight_plus_assist menampilkan Bantuan counterweight'
);
assert(
  formatLoadDisplay('bodyweight', 0, 8) === 'Bodyweight (8 reps)',
  'Format bodyweight menampilkan Bodyweight (reps)'
);

// ============================================================================
// SUITE 4: Validasi & Penyimpanan Data Assessment Gym
// ============================================================================
console.log('\n[Suite 4: Validasi & Penyimpanan Data Assessment]');

// Setup test user in localStorage
const testUser: UserProfile = {
  id: 'test-gym-user-1',
  name: 'Gym Athlete',
  email: 'gym@eazyfit.app',
  createdAt: new Date().toISOString(),
  hasCompletedAssessment: true,
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'full_gym',
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    hasDumbbells: true,
    hasBarbell: true,
    hasBench: true,
    hasPullUpBarAccess: true,
    isCompleted: true,
    completedAt: new Date().toISOString(),
  },
  activeProgramId: 'hypertrophy_builder',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: new Date().toISOString().split('T')[0],
  streakDays: 1,
  lastActiveDate: new Date().toISOString().split('T')[0],
};
StorageService.saveCurrentUser(testUser);

// Valid session with mixed gym records
const gymSession: FitnessAssessmentSession = {
  id: 'gym-assess-1',
  date: new Date().toISOString().split('T')[0],
  entryType: 'manual_entry',
  tests: [
    {
      id: 'push_up',
      name: 'Jumlah Push-up Bersih dalam 60 Detik',
      category: 'upper_body',
      reps: 25,
      status: 'completed',
      measuredDate: '2026-10-20',
    },
    {
      id: 'plank',
      name: 'Durasi Plank (Maksimal 60 Detik)',
      category: 'core',
      durationSeconds: 50,
      status: 'completed',
      measuredDate: '2026-10-20',
    },
  ],
  dumbbellRecords: [
    {
      id: 'rec_bench',
      exerciseName: 'Barbell Bench Press',
      category: 'chest',
      equipmentType: 'barbell',
      loadType: 'barbell_total',
      weightKg: 65,
      reps: 8,
      sets: 3,
      notes: 'Olympic bar + plat 45 kg',
    },
    {
      id: 'rec_pulldown',
      exerciseName: 'Lat Pulldown',
      category: 'back',
      equipmentType: 'cable',
      loadType: 'cable_stack',
      weightKg: 50,
      reps: 10,
      sets: 3,
    },
    {
      id: 'rec_assisted_pullup',
      exerciseName: 'Assisted Pull-Up',
      category: 'back',
      equipmentType: 'assisted_machine',
      loadType: 'bodyweight_plus_assist',
      weightKg: 15,
      reps: 8,
      sets: 3,
    },
    {
      id: 'rec_pullup',
      exerciseName: 'Pull-Up',
      category: 'back',
      equipmentType: 'bodyweight',
      loadType: 'bodyweight',
      weightKg: 0,
      reps: 7,
      sets: 3,
    },
  ],
  summaryBaseline: 'Tercatat 2 tolok ukur kebugaran dan 4 riwayat gerakan gym.',
};

const validationOutcome = StorageService.validateAndCompleteAssessment(gymSession);
assert(validationOutcome.success === true, 'Penyimpanan assessment gym berhasil divalidasi');

const savedUser = StorageService.getCurrentUser();
assert(
  savedUser?.latestFitnessAssessment?.dumbbellRecords?.length === 4,
  'Pengguna memiliki 4 entri catatan latihan beban tersimpan'
);
assert(
  savedUser?.latestFitnessAssessment?.dumbbellRecords?.[0].exerciseName === 'Barbell Bench Press',
  'Barbell Bench Press tersimpan dengan benar'
);
assert(
  savedUser?.latestFitnessAssessment?.dumbbellRecords?.[0].loadType === 'barbell_total',
  'Load type barbell_total tersimpan dengan benar'
);
assert(
  savedUser?.latestFitnessAssessment?.dumbbellRecords?.[2].loadType === 'bodyweight_plus_assist',
  'Assisted Pull-Up dengan loadType bodyweight_plus_assist tersimpan dengan benar'
);

// Validation failure case: Invalid weight (< 0) on weighted exercise
const invalidSession: FitnessAssessmentSession = {
  id: 'invalid-assess-1',
  date: new Date().toISOString().split('T')[0],
  entryType: 'manual_entry',
  tests: [],
  dumbbellRecords: [
    {
      id: 'rec_bad',
      exerciseName: 'Leg Press',
      loadType: 'machine_stack',
      weightKg: -10, // Invalid!
      reps: 10,
      sets: 3,
    },
  ],
};
const invalidOutcome = StorageService.validateAndCompleteAssessment(invalidSession);
assert(invalidOutcome.success === false, 'Validasi menolak beban negatif pada latihan berbeban');

// ============================================================================
// SUITE 5: Pengujian 5 Skenario Spesifik Kebutuhan Pengguna
// ============================================================================
console.log('\n[Suite 5: Pengujian 5 Skenario Spesifik Kebutuhan Pengguna]');

// Skenario 1: Pengguna memilih gym lengkap
const scenario1Exercises = getAvailableGymExercises('full_gym');
assert(
  scenario1Exercises.length >= 25,
  'Skenario 1: Pengguna memilih gym lengkap melihat katalog lengkap gerakan gym'
);
assert(
  scenario1Exercises.some((e) => e.name === 'Barbell Bench Press') &&
  scenario1Exercises.some((e) => e.name === 'Lat Pulldown') &&
  scenario1Exercises.some((e) => e.name === 'Leg Press'),
  'Skenario 1: Tersedia latihan dada, punggung, dan kaki berbasis alat gym'
);

// Skenario 2: Pengguna hanya memiliki dumbbell di rumah
const scenario2Exercises = getAvailableGymExercises('home_dumbbells', { hasDumbbells: true });
assert(
  scenario2Exercises.every((e) => e.equipmentType === 'dumbbell' || e.equipmentType === 'bodyweight'),
  'Skenario 2: Pengguna hanya melihat gerakan dumbbell dan bodyweight'
);
assert(
  !scenario2Exercises.some((e) => e.equipmentType === 'barbell' || e.equipmentType === 'cable' || e.equipmentType === 'machine'),
  'Skenario 2: Gerakan barbell, kabel, dan mesin disembunyikan'
);

// Skenario 3: Pengguna tidak memiliki peralatan
const scenario3Exercises = getAvailableGymExercises('bodyweight_only', {
  hasDumbbells: false,
  hasBarbell: false,
  hasBench: false,
  hasPullUpBarAccess: false,
});
assert(
  scenario3Exercises.length === 0,
  'Skenario 3: Pengguna tanpa peralatan tidak mendapatkan gerakan beban gym/dumbbell'
);

// Skenario 4: Pengguna mengisi beban dan repetisi pada beberapa gerakan gym
const user4: UserProfile = {
  ...testUser,
  id: 'test-scenario-4',
};
StorageService.saveCurrentUser(user4);

const scenario4Session: FitnessAssessmentSession = {
  id: 'session-scenario-4',
  date: '2026-10-20',
  entryType: 'manual_entry',
  tests: [
    {
      id: 'push_up',
      name: 'Jumlah Push-up Bersih dalam 60 Detik',
      category: 'upper_body',
      reps: 20,
      status: 'completed',
      measuredDate: '2026-10-20',
    },
  ],
  dumbbellRecords: [
    {
      id: 'sc4_rec1',
      exerciseName: 'Barbell Bench Press',
      category: 'chest',
      equipmentType: 'barbell',
      loadType: 'barbell_total',
      weightKg: 70,
      reps: 8,
      sets: 3,
      notes: 'Beban aman dan terkendali',
    },
    {
      id: 'sc4_rec2',
      exerciseName: 'Lat Pulldown',
      category: 'back',
      equipmentType: 'cable',
      loadType: 'cable_stack',
      weightKg: 55,
      reps: 10,
      sets: 3,
    },
    {
      id: 'sc4_rec3',
      exerciseName: 'Leg Press',
      category: 'legs',
      equipmentType: 'machine',
      loadType: 'machine_stack',
      weightKg: 140,
      reps: 12,
      sets: 3,
    },
  ],
};
const sc4Outcome = StorageService.validateAndCompleteAssessment(scenario4Session);
assert(sc4Outcome.success === true, 'Skenario 4: Pengisian beban dan repetisi beberapa gerakan gym berhasil divalidasi');
const sc4SavedUser = StorageService.getCurrentUser();
const sc4Records = sc4SavedUser?.latestFitnessAssessment?.dumbbellRecords || [];
assert(sc4Records.length === 3, 'Skenario 4: Tersimpan tepat 3 catatan gerakan gym');
assert(
  sc4Records[0].exerciseName === 'Barbell Bench Press' && sc4Records[0].weightKg === 70 && sc4Records[0].reps === 8,
  'Skenario 4: Data Barbell Bench Press (70 kg x 8 reps) tersimpan presisi tanpa tertukar'
);
assert(
  sc4Records[1].exerciseName === 'Lat Pulldown' && sc4Records[1].weightKg === 55 && sc4Records[1].reps === 10,
  'Skenario 4: Data Lat Pulldown (55 kg x 10 reps) tersimpan presisi'
);
assert(
  sc4Records[2].exerciseName === 'Leg Press' && sc4Records[2].weightKg === 140 && sc4Records[2].reps === 12,
  'Skenario 4: Data Leg Press (140 kg x 12 reps) tersimpan presisi'
);

// Skenario 5: Pengguna melewati gerakan yang belum pernah dilakukan
const user5: UserProfile = {
  ...testUser,
  id: 'test-scenario-5',
};
StorageService.saveCurrentUser(user5);

// Pengguna hanya mengisi 1 gerakan (misal Barbell Bench Press) dan melewati puluhan gerakan lainnya
const scenario5Session: FitnessAssessmentSession = {
  id: 'session-scenario-5',
  date: '2026-10-20',
  entryType: 'manual_entry',
  tests: [
    {
      id: 'push_up',
      name: 'Jumlah Push-up Bersih dalam 60 Detik',
      category: 'upper_body',
      reps: 15,
      status: 'completed',
      measuredDate: '2026-10-20',
    },
  ],
  // Hanya 1 gerakan diisi, gerakan lain tidak ada dalam array (bukan 0 kg atau 0 reps)
  dumbbellRecords: [
    {
      id: 'sc5_rec1',
      exerciseName: 'Barbell Bench Press',
      category: 'chest',
      equipmentType: 'barbell',
      loadType: 'barbell_total',
      weightKg: 50,
      reps: 10,
      sets: 3,
    },
  ],
};
const sc5Outcome = StorageService.validateAndCompleteAssessment(scenario5Session);
assert(sc5Outcome.success === true, 'Skenario 5: Assessment dengan gerakan terlewat tetap valid');
const sc5SavedUser = StorageService.getCurrentUser();
const sc5Records = sc5SavedUser?.latestFitnessAssessment?.dumbbellRecords || [];
assert(sc5Records.length === 1, 'Skenario 5: Hanya gerakan yang diisi yang disimpan, tidak ada data dummy');
assert(
  !sc5Records.some((r) => r.weightKg === 0 && r.loadType !== 'bodyweight'),
  'Skenario 5: Gerakan yang tidak diisi tidak dianggap sebagai nilai nol'
);
assert(
  sc5Records.find((r) => r.exerciseName === 'Leg Press') === undefined,
  'Skenario 5: Gerakan yang belum pernah dilakukan (contoh Leg Press) tetap undefined/kosong dan tidak dipaksa terdaftar'
);

console.log(`\n========================================`);
console.log(`TEST SUMMARY: ${passed} / ${passed + failed} PASSED`);
if (failed === 0) {
  console.log(`🎉 ALL GYM FITNESS ASSESSMENT TESTS COMPLETED SUCCESSFULLY!`);
} else {
  console.error(`💥 SOME TESTS FAILED!`);
  process.exit(1);
}
