import { StorageService, getLocalDateString } from './storageService';
import {
  UserProfile,
  UserAssessment,
  FitnessAssessmentSession,
} from '../types';
import {
  ALL_CAPABILITY_EXERCISES,
  BODYWEIGHT_CAPABILITY_EXERCISES,
  DUMBBELL_CAPABILITY_EXERCISES,
  GYM_MACHINE_CAPABILITY_EXERCISES,
  getAvailableCapabilities,
} from '../data/capabilitiesRegistry';
import {
  evaluateMovementPatternProficiencies,
  findUserRecordedLoad,
  matchWorkoutProgram,
  adaptProgramToUser,
  getProgramById,
} from './programEngine';

console.log('--- MULAI PENGUJIAN FITUR PROFIL & DATA KEMAMPUAN LATIHAN ---');

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  } else {
    console.log('✅ PASS:', msg);
  }
}

// Mock localStorage for test environment if running in node/tsx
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

// Clean storage
localStorage.clear();

// -------------------------------------------------------------
// SUITE 1: KATEGORI & REGISTRI GERAKAN KEMAMPUAN (REQUIREMENT 3)
// -------------------------------------------------------------
console.log('\n[Suite 1: Kategori & Registri Gerakan Kemampuan]');

assert(BODYWEIGHT_CAPABILITY_EXERCISES.length >= 8, 'Kategori A (Berat Badan) memiliki setidaknya 8 gerakan');
assert(BODYWEIGHT_CAPABILITY_EXERCISES.some((e) => e.id === 'push_up'), 'Mendukung Push-Up');
assert(BODYWEIGHT_CAPABILITY_EXERCISES.some((e) => e.id === 'pull_up'), 'Mendukung Pull-Up');
assert(BODYWEIGHT_CAPABILITY_EXERCISES.some((e) => e.id === 'bodyweight_squat'), 'Mendukung Squat');
assert(BODYWEIGHT_CAPABILITY_EXERCISES.some((e) => e.id === 'bodyweight_lunge'), 'Mendukung Lunge');
assert(BODYWEIGHT_CAPABILITY_EXERCISES.some((e) => e.id === 'plank'), 'Mendukung Plank');

assert(DUMBBELL_CAPABILITY_EXERCISES.length >= 8, 'Kategori B (Dumbbell) memiliki setidaknya 8 gerakan');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'dumbbell_shoulder_press'), 'Mendukung Dumbbell Shoulder Press');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'dumbbell_lateral_raise'), 'Mendukung Dumbbell Lateral Raise');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'dumbbell_bench_press'), 'Mendukung Dumbbell Chest Press / Floor Press');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'dumbbell_biceps_curl'), 'Mendukung Dumbbell Biceps Curl');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'hammer_curl'), 'Mendukung Hammer Curl');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'one_arm_dumbbell_row'), 'Mendukung One-Arm Dumbbell Row');
assert(DUMBBELL_CAPABILITY_EXERCISES.some((e) => e.id === 'dumbbell_romanian_deadlift'), 'Mendukung Dumbbell Romanian Deadlift');

assert(GYM_MACHINE_CAPABILITY_EXERCISES.length >= 15, 'Kategori C (Gym & Mesin) memiliki gerakan lengkap');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'barbell_bench_press'), 'Mendukung Barbell Bench Press');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'machine_chest_press'), 'Mendukung Machine Chest Press');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'lat_pulldown'), 'Mendukung Lat Pulldown');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'cable_triceps_pushdown'), 'Mendukung Cable Triceps Pushdown');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'barbell_back_squat'), 'Mendukung Barbell Back Squat');
assert(GYM_MACHINE_CAPABILITY_EXERCISES.some((e) => e.id === 'leg_press'), 'Mendukung Leg Press');

// -------------------------------------------------------------
// SUITE 2: DAY 1 ASSESSMENT DATA MUNCUL DI PROFIL & KEMAMPUAN (REQUIREMENT 2 & 9)
// -------------------------------------------------------------
console.log('\n[Suite 2: Integrasi Single Source of Truth dengan Day 1 Assessment]');

// Setup user with Day 1 Assessment completed: 15 push-ups, 37s plank, 26 squats, and 2 dumbbell exercises
const testUser: UserProfile = {
  id: 'usr_test_cap',
  name: 'Andi Pratama',
  email: 'andi@eazyfit.app',
  createdAt: new Date().toISOString(),
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'home_dumbbells',
    specificEquipment: ['bodyweight', 'dumbbells', 'pull_up_bar'],
    daysPerWeek: 4,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasDumbbells: true,
    hasPullUpBarAccess: true,
    heightCm: 175,
    weightKg: 70,
    targetWeightKg: 74,
    isCompleted: true,
    completedAt: '2026-10-20T10:00:00Z',
  },
  activeProgramId: 'hypertrophy_builder',
  latestFitnessAssessment: {
    id: 'assess_day1_initial',
    date: '2026-10-20',
    entryType: 'guided_test',
    tests: [
      {
        id: 'push_up',
        name: 'Push-up',
        category: 'upper_body',
        movementVariation: 'Standard Floor Push-up',
        reps: 15,
        difficultyRating: 3,
        status: 'completed',
        measuredDate: '2026-10-20',
      },
      {
        id: 'plank',
        name: 'Plank',
        category: 'core',
        movementVariation: 'Forearm Plank',
        durationSeconds: 37,
        difficultyRating: 4,
        status: 'completed',
        measuredDate: '2026-10-20',
      },
      {
        id: 'bodyweight_squat',
        name: 'Bodyweight Squat',
        category: 'lower_body',
        movementVariation: 'Bodyweight Air Squat',
        reps: 26,
        difficultyRating: 2,
        status: 'completed',
        measuredDate: '2026-10-20',
      },
    ],
    dumbbellRecords: [
      {
        id: 'db_sp_1',
        exerciseName: 'Dumbbell Shoulder Press',
        loadType: 'per_dumbbell',
        weightKg: 8,
        reps: 10,
        sets: 3,
        notes: 'Teknik bersih',
        measuredDate: '2026-10-20',
      },
    ],
  },
  completedWorkouts: {
    '2026-10-20_day_1': {
      programId: 'hypertrophy_builder',
      dayNumber: 1,
      completedExercises: ['push_up', 'plank', 'bodyweight_squat'],
      durationMinutes: 15,
      completedDate: '2026-10-20',
    },
  },
  streakDays: 1,
  lastActiveDate: '2026-10-20',
  onboardingAccessState: 'program_ready',
  waterIntakeTodayMl: 1000,
  lastWaterDate: '2026-10-20',
};

StorageService.saveCurrentUser(testUser);
const loadedUser = StorageService.getCurrentUser()!;

// Verify that Day 1 data is directly present
const pushUpInitial = loadedUser.latestFitnessAssessment?.tests.find((t) => t.id === 'push_up');
assert(pushUpInitial?.reps === 15, 'Push-up awal dari Day 1 adalah 15 reps');
assert(pushUpInitial?.movementVariation === 'Standard Floor Push-up', 'Variasi push-up awal adalah Standard');

const plankInitial = loadedUser.latestFitnessAssessment?.tests.find((t) => t.id === 'plank');
assert(plankInitial?.durationSeconds === 37, 'Plank awal dari Day 1 adalah 37 detik');

const shoulderPressInitial = loadedUser.latestFitnessAssessment?.dumbbellRecords?.find(
  (r) => r.exerciseName === 'Dumbbell Shoulder Press'
);
assert(shoulderPressInitial?.weightKg === 8, 'Beban Dumbbell Shoulder Press awal adalah 8 kg');

// -------------------------------------------------------------
// SUITE 3: UPDATE KEMAMPUAN TANPA MENGULANG DAY 1 ASSESSMENT (REQUIREMENT 5 & 6)
// -------------------------------------------------------------
console.log('\n[Suite 3: Memperbarui Data Kemampuan Mandiri]');

// Skenario: Setelah beberapa minggu latihan, kemampuan push-up meningkat dari 15 menjadi 25 repetisi
const updatedPushUp = StorageService.updateBodyweightCapability({
  id: 'push_up',
  name: 'Push-Up',
  movementVariation: 'Standard Floor Push-up',
  reps: 25,
  difficultyRating: 4,
  notes: 'Peningkatan progresif setelah 3 minggu latihan rutin',
  measuredDate: '2026-10-22',
});

assert(Boolean(updatedPushUp), 'Pembaruan kemampuan push-up berhasil disimpan');
const freshUser = StorageService.getCurrentUser()!;
const pushUpAfter = freshUser.latestFitnessAssessment?.tests.find((t) => t.id === 'push_up');
assert(pushUpAfter?.reps === 25, 'Kemampuan Push-up berhasil diperbarui menjadi 25 repetisi');
assert(pushUpAfter?.measuredDate === '2026-10-22', 'Tanggal pengukuran diperbarui menjadi 2026-10-22');

// Skenario: Menambahkan kemampuan gerakan baru: Dumbbell Romanian Deadlift (16 kg x 10 reps)
const addedRdl = StorageService.saveResistanceCapability({
  id: 'dumbbell_romanian_deadlift',
  exerciseName: 'Dumbbell Romanian Deadlift (RDL)',
  loadType: 'per_dumbbell',
  weightKg: 16,
  reps: 10,
  sets: 3,
  notes: 'Hip hinge terkontrol, punggung netral',
  measuredDate: '2026-10-22',
});

assert(Boolean(addedRdl), 'Penambahan gerakan dumbbell RDL berhasil disimpan');
const freshUser2 = StorageService.getCurrentUser()!;
const rdlRecord = freshUser2.latestFitnessAssessment?.dumbbellRecords?.find(
  (r) => r.id === 'dumbbell_romanian_deadlift' || r.exerciseName.includes('Romanian Deadlift')
);
assert(rdlRecord !== undefined, 'Gerakan Dumbbell RDL tersimpan di latestFitnessAssessment');
assert(rdlRecord?.weightKg === 16, 'Beban Dumbbell RDL tercatat 16 kg');
assert(rdlRecord?.reps === 10, 'Repetisi Dumbbell RDL tercatat 10 reps');

// -------------------------------------------------------------
// SUITE 4: HUBUNGAN DENGAN GENERATOR LATIHAN (REQUIREMENT 6)
// -------------------------------------------------------------
console.log('\n[Suite 4: Verifikasi Generator Latihan Membaca Data Terbaru]');

// Generator should now read the updated 25 push-up reps and 16kg RDL
const proficiencies = evaluateMovementPatternProficiencies(freshUser2);
const pushProficiency = proficiencies.find((p) => p.pattern === 'horizontal_push');
assert(pushProficiency !== undefined, 'Evaluasi pola gerak push ditemukan');
// With 25 push-ups, the user is classified in higher progression tier (Tier 3 or 4)
assert(
  pushProficiency?.currentLevel === 'intermediate' || pushProficiency?.currentLevel === 'advanced',
  'Kapasitas push-up 25 reps menaikkan level kemampuan menjadi intermediate/advanced'
);

// Check if findUserRecordedLoad finds the 16kg RDL
const rdlLoad = findUserRecordedLoad('dumbbell_romanian_deadlift', 'Dumbbell Romanian Deadlift', freshUser2);
assert(rdlLoad !== null, 'Generator menemukan beban terdata untuk Romanian Deadlift');
assert(rdlLoad?.weightKg === 16, 'Beban yang ditemukan generator adalah 16 kg');

// Recalibrate active program
const recalibrated = StorageService.recalibrateActiveProgram();
assert(Boolean(recalibrated), 'Penyelarasan program aktif dengan kemampuan baru berhasil');

// -------------------------------------------------------------
// SUITE 5: EDIT PROFIL DASAR TANPA MERUSAK RIWAYAT / STREAK (REQUIREMENT 2 & 7)
// -------------------------------------------------------------
console.log('\n[Suite 5: Edit Profil Dasar & Preservasi Riwayat Latihan]');

const prevCompletedWorkouts = { ...freshUser2.completedWorkouts };
const prevStreak = freshUser2.streakDays;

// Update basic profile: user gained muscle weight from 70kg to 72kg, and frequency from 4 to 5 days
const updatedProfile = StorageService.updateBasicProfile({
  weightKg: 72,
  daysPerWeek: 5,
  goal: 'muscle_building',
});

assert(Boolean(updatedProfile), 'Pembaruan profil dasar berhasil');
const freshUser3 = StorageService.getCurrentUser()!;
assert(freshUser3.assessment?.weightKg === 72, 'Berat badan terupdate menjadi 72 kg');
assert(freshUser3.assessment?.daysPerWeek === 5, 'Jadwal terupdate menjadi 5 hari/minggu');

// CRITICAL: Ensure past completed workouts and streaks were NOT wiped
assert(
  Object.keys(freshUser3.completedWorkouts).length === Object.keys(prevCompletedWorkouts).length,
  'Riwayat latihan masa lalu tidak terhapus saat profil diedit'
);
assert(
  freshUser3.completedWorkouts['2026-10-20_day_1'] !== undefined,
  'Sesi Day 1 yang telah selesai tetap utuh'
);
assert(freshUser3.streakDays === prevStreak, 'Streak disiplin tetap terjaga');

// -------------------------------------------------------------
// SUITE 6: PENGHAPUSAN DATA KEMAMPUAN DENGAN AMAN (REQUIREMENT 5)
// -------------------------------------------------------------
console.log('\n[Suite 6: Hapus Data Kemampuan]');

// Delete the RDL record
const userAfterDelete = StorageService.deleteCapabilityRecord('resistance', 'dumbbell_romanian_deadlift');
assert(Boolean(userAfterDelete), 'Penghapusan data kemampuan RDL berhasil');

const freshUser4 = StorageService.getCurrentUser()!;
const rdlAfterDelete = freshUser4.latestFitnessAssessment?.dumbbellRecords?.find(
  (r) => r.id === 'dumbbell_romanian_deadlift'
);
assert(rdlAfterDelete === undefined, 'Data RDL berhasil dihapus dari latestFitnessAssessment');

// The push-up record and past workout must still exist!
const pushUpStillExists = freshUser4.latestFitnessAssessment?.tests.find((t) => t.id === 'push_up');
assert(pushUpStillExists?.reps === 25, 'Data Push-up 25 reps tetap ada dan tidak ikut terhapus');
assert(
  freshUser4.completedWorkouts['2026-10-20_day_1'] !== undefined,
  'Riwayat sesi latihan Day 1 tidak terpengaruh oleh penghapusan data gerakan'
);

console.log('\n========================================');
console.log('🎉 SEMUA PENGUJIAN FITUR PROFIL & DATA KEMAMPUAN BERHASIL (100% PASSED)!');
console.log('========================================');
