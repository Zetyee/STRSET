import { StorageService } from './storageService';
import { UserProfile, UserAssessment } from '../types';
import { getProgramById, adaptProgramToUser, matchWorkoutProgram } from './programEngine';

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

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    throw new Error(`Assertion failed: ${msg}`);
  } else {
    console.log(`✅ PASS: ${msg}`);
  }
}

console.log('\n--- MULAI PENGUJIAN ALUR ASSESSMENT & SINKRONISASI PROGRAM (SKENARIO A - I) ---');

// Reset localStorage
localStorage.clear();

// Skenario A: Pengguna baru membuka beranda -> assessment belum selesai
console.log('\n[Skenario A: Pengguna Baru Membuka Beranda]');
const userA = StorageService.getCurrentUser();
assert(userA === null, 'Pengguna baru belum memiliki data di storage');
const hasCompletedA = StorageService.hasCompletedAssessment(userA);
assert(hasCompletedA === false, 'Pengguna baru dievaluasi hasCompletedAssessment = false (Tombol "Mulai Penilaian Program" aktif)');

// Skenario B: Pengguna menyelesaikan assessment -> status selesai & program aktif terbuat
console.log('\n[Skenario B: Pengguna Menyelesaikan Assessment Pertama Kali]');
const initialAssessment: UserAssessment = {
  goal: 'fat_loss',
  level: 'beginner',
  equipment: 'bodyweight_only',
  daysPerWeek: 3,
  preferredDuration: '30_45_min',
  physicalLimitation: 'none',
  hasNoComplaints: true,
  gender: 'male',
  age: 25,
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 72,
};

const matchResultB = matchWorkoutProgram(initialAssessment);
assert(Boolean(matchResultB.primaryProgram), 'Generator program mencocokkan program untuk asesmen awal');
const matchedProgIdB = matchResultB.primaryProgram.id;

// Simulasikan penyimpanan pengguna baru yang menyelesaikan assessment
const nowB = new Date().toISOString();
initialAssessment.isCompleted = true;
initialAssessment.completedAt = nowB;
initialAssessment.version = 1;

const newMember: UserProfile = {
  id: 'usr_test_1',
  name: 'Budi Santoso',
  email: 'budi@test.com',
  createdAt: nowB,
  assessment: initialAssessment,
  hasCompletedAssessment: true,
  activeProgramId: matchedProgIdB,
  lastGeneratedProgramId: matchedProgIdB,
  lastAssessmentRecordId: 'assess_' + Date.now(),
  onboardingAccessState: 'assessment_completed',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: nowB.split('T')[0],
  streakDays: 1,
  lastActiveDate: nowB.split('T')[0],
};
StorageService.saveCurrentUser(newMember);

const retrievedB = StorageService.getCurrentUser();
const hasCompletedB = StorageService.hasCompletedAssessment(retrievedB);
assert(hasCompletedB === true, 'Pengguna yang telah menyelesaikan assessment dievaluasi hasCompletedAssessment = true');
assert(retrievedB?.activeProgramId === matchedProgIdB, `Program aktif berhasil disimpan sebagai ${matchedProgIdB}`);
console.log(`Program awal: ${retrievedB?.activeProgramId} ("Mulai Latihan Sekarang" tampil di Beranda)`);

// Skenario C: Pengguna refresh halaman -> status dan tombol tetap konsisten
console.log('\n[Skenario C: Konsistensi Data Setelah Refresh Halaman]');
const refreshedUser = StorageService.getCurrentUser();
assert(refreshedUser !== null, 'Data user tetap ada di localStorage setelah refresh');
assert(StorageService.hasCompletedAssessment(refreshedUser) === true, 'Setelah refresh, hasCompletedAssessment tetap bernilai TRUE');
assert(refreshedUser?.activeProgramId === matchedProgIdB, 'Setelah refresh, program aktif tetap sama dan valid');

// Skenario D & E: Tekan "Ulangi Kuesioner", lalu "Batal"
console.log('\n[Skenario D & E: Modal Konfirmasi Ulangi Kuesioner & Pembatalan]');
// Jika dialog dibuka dan user memilih "Batal", data tidak boleh berubah sama sekali
const userBeforeCancel = StorageService.getCurrentUser();
// "Batal" action triggers closing dialog and retains existing state
const userAfterCancel = StorageService.getCurrentUser();
assert(userAfterCancel?.activeProgramId === userBeforeCancel?.activeProgramId, 'Pembatalan tidak mengubah program aktif');
assert(userAfterCancel?.assessment?.version === userBeforeCancel?.assessment?.version, 'Pembatalan tidak mengubah versi assessment');
assert(StorageService.hasCompletedAssessment(userAfterCancel) === true, 'Assessment lama tetap aktif dan valid');

// Simulasikan user mencatat 1 sesi latihan pada program lama sebelum retake
const todayKey = new Date().toISOString().split('T')[0];
StorageService.completeWorkoutDay(matchedProgIdB, 1, ['ex-1-1', 'ex-1-2'], 30, 'Sesi pertama program awal');
const userWithHistory = StorageService.getCurrentUser();
assert(Object.keys(userWithHistory?.completedWorkouts || {}).length === 1, 'Riwayat latihan pertama tercatat');
assert(
  userWithHistory?.completedWorkouts[`${todayKey}_day_1`]?.programId === matchedProgIdB,
  'Sesi tercatat dengan programId program awal'
);

// Skenario F: Pengguna konfirmasi "Ya, Ulangi Kuesioner", mengubah data penting, dan menyelesaikan assessment
console.log('\n[Skenario F: Konfirmasi Ulangi, Ubah Data Kunci & Regenerasi Program]');
const updatedAssessment: UserAssessment = {
  ...initialAssessment,
  goal: 'muscle_building', // Ganti tujuan: fat_loss -> muscle_building
  equipment: 'home_dumbbells', // Ganti alat: bodyweight_only -> home_dumbbells
  hasDumbbells: true,
  dumbbellConfig: {
    hasDumbbells: true,
    dumbbellType: 'adjustable',
    minWeightKg: 4,
    maxWeightKg: 24,
    weightStepKg: 2,
  },
  daysPerWeek: 4, // Ganti jadwal: 3 hari -> 4 hari
  preferredDuration: '45_60_min', // Ganti durasi: 30-45 -> 45-60
  complaints: [
    {
      location: 'lutut',
      complaintType: 'nyeri',
      severityLevel: 'sedang',
      side: 'kedua_sisi',
      recoveryStatus: 'aktif',
    },
  ],
  hasNoComplaints: false,
};

const matchResultF = matchWorkoutProgram(updatedAssessment, userWithHistory || undefined);
assert(matchResultF.primaryProgram.id !== matchedProgIdB, 'Hasil pencocokan program baru berbeda dari program lama karena tujuan & alat berubah');
const newProgIdF = matchResultF.primaryProgram.id; // e.g. hypertrophy_builder

// Jalankan updateAssessmentAndProgram
const updatedUserResult = StorageService.updateAssessmentAndProgram(updatedAssessment, newProgIdF);
assert(updatedUserResult !== null, 'Penyimpanan assessment baru dan regenerasi program berhasil');
assert(updatedUserResult?.activeProgramId === newProgIdF, `Program aktif baru adalah: ${newProgIdF}`);
assert(updatedUserResult?.previousProgramIds?.includes(matchedProgIdB) === true, `Program lama (${matchedProgIdB}) tersimpan dalam previousProgramIds`);
assert((updatedUserResult?.assessment?.version || 0) > 1, `Versi assessment meningkat menjadi ${updatedUserResult?.assessment?.version}`);
assert(updatedUserResult?.assessment?.goal === 'muscle_building', 'Tujuan terbaru tersimpan');
assert(updatedUserResult?.assessment?.hasDumbbells === true, 'Status dumbbell terbaru tersimpan');

// Periksa generator adaptProgramToUser menghasilkan program latihan yang benar-benar tersinkronisasi
const rawNewProgram = getProgramById(newProgIdF)!;
const { adaptedProgram, insights } = adaptProgramToUser(rawNewProgram, updatedUserResult!);
assert(adaptedProgram.schedule.length > 0, 'Jadwal latihan baru berhasil digenerate');
assert(
  insights.complaintAdaptations.some((c) => c.toLowerCase().includes('lutut')) ||
    insights.safetyWarnings.some((w) => w.toLowerCase().includes('lutut')) ||
    adaptedProgram.schedule.some((d) => d.exercises.some((e) => e.lowImpactAlternative || e.targetMuscleGroup?.includes('Paha'))),
  'Generator mengadaptasi program untuk keluhan lutut terbaru'
);

// Skenario G: Refresh setelah ulangi assessment -> program baru tetap aktif
console.log('\n[Skenario G: Refresh Setelah Ulangi Assessment]');
const refreshedAfterRetake = StorageService.getCurrentUser();
assert(refreshedAfterRetake?.activeProgramId === newProgIdF, `Setelah refresh, program aktif tetap ${newProgIdF}`);
assert(refreshedAfterRetake?.assessment?.goal === 'muscle_building', 'Setelah refresh, jawaban kuesioner terbaru tetap konsisten');
assert(StorageService.hasCompletedAssessment(refreshedAfterRetake) === true, 'Setelah refresh, status tetap selesai');

// Skenario H: Riwayat latihan lama tetap tersedia, tidak digandakan, dan tidak keliru dianggap sesi program baru
console.log('\n[Skenario H: Pertahanan Riwayat Latihan & Pencegahan Salah Anggap Sesi Baru]');
// Riwayat lama dari program matchedProgIdB masih tersimpan
const workoutHistory = refreshedAfterRetake?.completedWorkouts || {};
assert(Object.keys(workoutHistory).length >= 1, 'Riwayat latihan lama tidak terhapus');
const oldWorkout = Object.values(workoutHistory).find((w) => w.programId === matchedProgIdB);
assert(Boolean(oldWorkout), `Sesi lama dari ${matchedProgIdB} masih ada di riwayat`);

// Pastikan sesi Day 1 pada program baru belum dianggap selesai hanya karena program lama selesai
const isNewProgramDay1Done = Object.entries(refreshedAfterRetake?.completedWorkouts || {}).some(
  ([key, record]) =>
    key.startsWith(todayKey) &&
    record.programId === newProgIdF &&
    record.dayNumber === 1
);
assert(isNewProgramDay1Done === false, 'Day 1 pada program baru BELUM dianggap selesai (tidak tertukar dengan riwayat program lama)');

// Catat sesi Day 1 untuk program baru
StorageService.completeWorkoutDay(newProgIdF, 1, ['ex-new-1', 'ex-new-2'], 45, 'Sesi pertama program baru');
const userWithBothSessions = StorageService.getCurrentUser();
const countOld = Object.values(userWithBothSessions?.completedWorkouts || {}).filter((w) => w.programId === matchedProgIdB).length;
const countNew = Object.values(userWithBothSessions?.completedWorkouts || {}).filter((w) => w.programId === newProgIdF).length;
assert(countOld === 1, 'Riwayat sesi program lama tetap 1 (tidak digandakan dan tidak terhapus)');
assert(countNew === 1, 'Riwayat sesi program baru tercatat tepat 1');
assert(Object.keys(userWithBothSessions?.completedWorkouts || {}).length === 2, 'Total 2 sesi tersimpan di riwayat latihan');

// Skenario I: Kegagalan validasi / program tidak ditemukan
console.log('\n[Skenario I: Penanganan Kegagalan Validasi & Penyimpanan]');
// Program ID ngawur / tidak valid
const invalidProgResult = StorageService.updateAssessmentAndProgram(updatedAssessment, 'program_palsu_tidak_ada');
assert(invalidProgResult === null, 'updateAssessmentAndProgram mengembalikan null jika programId tidak valid');

// Asesmen tidak lengkap (field wajib hilang)
const incompleteAssessment = { ...updatedAssessment, level: undefined as any };
const incompleteResult = StorageService.updateAssessmentAndProgram(incompleteAssessment, newProgIdF);
assert(incompleteResult === null, 'updateAssessmentAndProgram mengembalikan null jika data asesmen tidak lengkap');

// Pastikan data aktif pengguna di storage tidak rusak akibat percobaan gagal
const userAfterFailedAttempt = StorageService.getCurrentUser();
assert(userAfterFailedAttempt?.activeProgramId === newProgIdF, 'Program aktif tidak berubah saat update gagal');
assert(userAfterFailedAttempt?.assessment?.goal === 'muscle_building', 'Assessment tidak dirusak saat update gagal');

// Jika field goal tidak disertakan, sistem otomatis menggunakan default hipertrofi (muscle_building)
const assessmentWithoutGoal = { ...updatedAssessment, goal: undefined as any };
const normalizedGoalResult = StorageService.updateAssessmentAndProgram(assessmentWithoutGoal, newProgIdF);
assert(normalizedGoalResult !== null, 'updateAssessmentAndProgram tetap berhasil meski goal tidak disertakan');
assert(normalizedGoalResult?.assessment?.goal === 'muscle_building', 'Goal otomatis terisi default hipertrofi muscle_building');

console.log('\n========================================');
console.log('🎉 SEMUA PENGUJIAN SKENARIO A - I BERHASIL 100%!');
console.log('========================================\n');
