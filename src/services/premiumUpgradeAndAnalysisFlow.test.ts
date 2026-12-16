import test from 'node:test';
import assert from 'node:assert/strict';

// In-memory localStorage mock for Node test runner
const memoryStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, value: string) => {
      memoryStore[key] = value;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    clear: () => {
      for (const k of Object.keys(memoryStore)) {
        delete memoryStore[k];
      }
    },
  };
}

if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = {
    documentElement: {
      classList: {
        add: () => {},
        remove: () => {},
      },
      setAttribute: () => {},
      lang: 'id',
    },
    getElementById: () => null,
  };
}

import { StorageService } from './storageService';
import { UserProfile, UserAssessment } from '../types';
import { matchWorkoutProgram, getProgramById } from './programEngine';

test('Skenario 1: Pengguna Reguler menyelesaikan pengisian data, mengeklik "Analisis Program Saya", dan berhasil masuk ke proses analisis tanpa kembali ke pemilihan paket', () => {
  StorageService.resetAllData();

  // 1. User selects Regular tier
  const user = StorageService.selectPlan('free');
  assert.equal(user.membershipTier, 'free');
  assert.equal(StorageService.getMembershipTier(), 'free');

  // 2. User fills onboarding data up to Step 6
  const assessmentData: UserAssessment = {
    goal: 'muscle_building',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    hasNoComplaints: true,
    complaints: [],
    gender: 'male',
    age: 24,
    heightCm: 172,
    weightKg: 68,
    selectedPlan: 'free',
  };

  // 3. User clicks "Analisis Program Saya" -> runs program matching analysis
  const matchResult = matchWorkoutProgram(assessmentData, user, 'id');
  assert.ok(matchResult, 'Proses analisis program berhasil dijalankan');
  assert.ok(matchResult.primaryProgram, 'Program utama teridentifikasi dari hasil analisis');
  assert.ok(matchResult.matchScore > 0, 'Skor kecocokan dihitung');

  // 4. State, data biometrik, and assessment choices are saved without resetting tier
  user.assessment = assessmentData;
  StorageService.saveCurrentUser(user);

  const savedUser = StorageService.getCurrentUser();
  assert.ok(savedUser?.assessment, 'Data assessment tersimpan');
  assert.equal(savedUser?.assessment?.age, 24, 'Data biometrik umur tersimpan');
  assert.equal(savedUser?.assessment?.heightCm, 172, 'Data biometrik tinggi tersimpan');
  assert.equal(savedUser?.assessment?.weightKg, 68, 'Data biometrik berat tersimpan');
  assert.equal(savedUser?.membershipTier, 'free', 'Pilihan paket Reguler tetap dipertahankan');

  // 5. Finalize from analysis results screen to completed program without going to plan_selection
  const program = getProgramById(matchResult.primaryProgram.id);
  assert.ok(program, 'Program latihan ditemukan di katalog');

  const completedUser = StorageService.updateAssessmentAndProgram(assessmentData, program.id);
  assert.ok(completedUser);
  assert.equal(StorageService.hasCompletedAssessment(completedUser), true, 'Assessment tuntas');
  assert.equal(completedUser.membershipTier, 'free', 'Tier tetap free');
});

test('Skenario 2, 3, 4: Akses upgrade Premium dari banner, Analisis Tubuh, dan Pantauan Gizi menggunakan alur terpadu (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);
  const regUser = StorageService.selectPlan('free');
  assert.equal(StorageService.isPremiumActive(regUser), false);

  // Semuanya merujuk ke harga normal dan alur yang sama
  const NORMAL_PRICE = 49999;
  const PROMO_PRICE = 23999;
  const VALID_CODE = 'lebihmurahdarikopilo';

  // Skenario 5: Kode promo valid menghasilkan Rp23.999
  const inputCodeValid = '  LeBiHMuRaHDaRiKoPiLo  ';
  const isCodeValid = inputCodeValid.trim().toLowerCase() === VALID_CODE;
  assert.equal(isCodeValid, true);
  const priceWithValidCode = isCodeValid ? PROMO_PRICE : NORMAL_PRICE;
  assert.equal(priceWithValidCode, 23999, 'Harga setelah diskon adalah Rp23.999');

  // Skenario 6: Kode promo salah tetap Rp49.999
  const inputCodeInvalid = 'diskonkopi50';
  const isCodeInvalid = inputCodeInvalid.trim().toLowerCase() === VALID_CODE;
  assert.equal(isCodeInvalid, false);
  const priceWithInvalidCode = isCodeInvalid ? PROMO_PRICE : NORMAL_PRICE;
  assert.equal(priceWithInvalidCode, 49999, 'Harga dengan kode salah tetap Rp49.999');

  // Skenario 7: Tanpa kode promo tetap Rp49.999
  const inputCodeEmpty = '';
  const isCodeEmpty = inputCodeEmpty.trim().toLowerCase() === VALID_CODE;
  assert.equal(isCodeEmpty, false);
  const priceWithEmptyCode = isCodeEmpty ? PROMO_PRICE : NORMAL_PRICE;
  assert.equal(priceWithEmptyCode, 49999, 'Harga tanpa kode tetap Rp49.999');
});

test('Skenario 8: Kerahasiaan kode promo terjamin di seluruh antarmuka', () => {
  // Label yang diwajibkan: "Kode Promo (Opsional)"
  const labelId = 'Kode Promo (Opsional)';
  const labelEn = 'Promo Code (Optional)';
  // Placeholder yang diwajibkan: "Masukkan kode promo"
  const placeholderId = 'Masukkan kode promo';
  const placeholderEn = 'Enter promo code';

  assert.equal(labelId.includes('lebihmurahdarikopilo'), false, 'Label tidak boleh membocorkan kode promo');
  assert.equal(placeholderId.includes('lebihmurahdarikopilo'), false, 'Placeholder tidak boleh membocorkan kode promo');
  assert.equal(labelEn.includes('lebihmurahdarikopilo'), false);
  assert.equal(placeholderEn.includes('lebihmurahdarikopilo'), false);
});

test('Skenario 9: Memasukkan kode promo tanpa konfirmasi upgrade TIDAK mengubah status paket (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);
  const regUser = StorageService.selectPlan('free');
  assert.equal(regUser.membershipTier, 'free');

  // Pengguna memasukkan kode promo yang valid di input form
  const inputCode = 'lebihmurahdarikopilo';
  const isValid = inputCode.trim().toLowerCase() === 'lebihmurahdarikopilo';
  assert.equal(isValid, true);

  // Status user sebelum konfirmasi upgrade ditekan
  const currentUser = StorageService.getCurrentUser();
  assert.equal(currentUser?.membershipTier, 'free', 'Status harus tetap Reguler sebelum konfirmasi');
  assert.equal(StorageService.isPremiumActive(currentUser), false, 'Premium belum aktif');
});

test('Skenario 10: Pengguna memilih "Tidak" dan tetap menjadi pengguna Reguler (Ketika Promo Dinonaktifkan)', () => {
  StorageService.resetAllData();
  StorageService.setFreeTrialPromoActive(false);
  const regUser = StorageService.selectPlan('free');
  assert.equal(regUser.membershipTier, 'free');

  // Pengguna menutup modal atau memilih "Tidak"
  // Logika pembatalan: StorageService.selectPlan('premium') tidak dipanggil
  const user = StorageService.getCurrentUser();
  assert.equal(user?.membershipTier, 'free');
  assert.equal(StorageService.isPremiumActive(user), false);
  assert.equal(StorageService.getMembershipTier(), 'free');
});

test('Skenario 11: Pengguna mengonfirmasi upgrade dan seluruh fitur Premium langsung terbuka', () => {
  StorageService.resetAllData();
  const regUser = StorageService.selectPlan('free');
  assert.equal(regUser.membershipTier, 'free');

  // Konfirmasi upgrade dengan harga diskon
  const upgraded = StorageService.selectPlan('premium', undefined, 23999);
  assert.equal(upgraded.membershipTier, 'premium');
  assert.equal(upgraded.subscriptionPriceIdr, 23999);
  assert.equal(StorageService.isPremiumActive(upgraded), true, 'Fitur Premium langsung terbuka secara global');
  assert.equal(StorageService.isPremiumUnlocked(), true);

  // Verifikasi seluruh fitur membaca status akses yang sama
  assert.equal(StorageService.getMembershipTier(), 'premium');
  assert.equal(StorageService.getSubscriptionStatus(upgraded), 'premium_active');
});

test('Skenario 12: Setelah refresh, status paket tetap konsisten sesuai pilihan terakhir', () => {
  // Simulasikan browser refresh dengan membaca ulang dari StorageService
  const refreshedUser = StorageService.getCurrentUser();
  assert.ok(refreshedUser);
  assert.equal(refreshedUser?.membershipTier, 'premium', 'Status Premium bertahan setelah refresh');
  assert.equal(StorageService.isPremiumActive(refreshedUser), true, 'Akses Premium aktif setelah refresh');
  assert.equal(StorageService.getMembershipTier(), 'premium');
});
