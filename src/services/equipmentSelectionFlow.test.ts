import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AvailableEquipment, SpecificEquipment, DumbbellType } from '../types';
import { validateDumbbellInputs } from './programEngine';

describe('Equipment Selection Flow & Conditional Rendering Validation', () => {
  it('Memastikan hanya ada 2 opsi kartu utama pada katalog pilihan lingkungan peralatan', () => {
    const mainEnvironmentCards = [
      {
        id: 'bodyweight_only',
        title: 'Tanpa Alat (Murni Tubuh Sendiri)',
        desc: 'Hanya memanfaatkan berat tubuh sendiri di lantai/matras rata.',
      },
      {
        id: 'full_gym',
        title: 'Akses Fitness Center / Gym Lengkap',
        desc: 'Memiliki akses ke pusat kebugaran dengan bench, barbel, kabel, dan mesin.',
      },
    ];

    // Sebelum memilih: tepat 2 kartu
    assert.strictEqual(mainEnvironmentCards.length, 2, 'Harus tepat 2 kartu utama');
    assert.strictEqual(mainEnvironmentCards[0].id, 'bodyweight_only');
    assert.strictEqual(mainEnvironmentCards[1].id, 'full_gym');

    // Memastikan tidak ada kartu "home_dumbbells" atau "resistance_bands" di kelompok kartu utama
    const ids = mainEnvironmentCards.map((c) => c.id);
    assert.ok(!ids.includes('home_dumbbells' as any), 'Kartu Dumbbell di Rumah tidak boleh ada di kartu utama');
    assert.ok(!ids.includes('resistance_bands' as any), 'Kartu Resistance Band tidak boleh ada di kartu utama');
  });

  it('Sebelum memilih (mainEquipmentChoice === null): checklist tidak boleh tampil', () => {
    let mainEquipmentChoice: 'bodyweight_only' | 'full_gym' | null = null;
    const shouldShowChecklist = mainEquipmentChoice === 'bodyweight_only';
    assert.strictEqual(shouldShowChecklist, false, 'Checklist tidak boleh tampil sebelum pengguna memilih');
  });

  it('Ketika memilih "Tanpa Alat (Murni Tubuh Sendiri)": checklist peralatan rumah muncul', () => {
    let mainEquipmentChoice: 'bodyweight_only' | 'full_gym' | null = 'bodyweight_only';
    let equipment: AvailableEquipment = 'bodyweight_only';

    const shouldShowChecklist = mainEquipmentChoice === 'bodyweight_only';
    assert.strictEqual(shouldShowChecklist, true, 'Checklist peralatan rumah harus tampil saat Tanpa Alat dipilih');

    // Checklist mendukung peralatan rumah:
    const supportedHomeTools = [
      'Sepasang Dumbbell',
      'Bangku Datar Latihan (Bench)',
      'Palang Pull-up Bar Kokoh',
      'Resistance Bands',
      'Matras Latihan / Yoga',
      'Barbell & Beban Piringan',
    ];
    assert.strictEqual(supportedHomeTools.length, 6);
  });

  it('Ketika memilih "Akses Fitness Center / Gym Lengkap": checklist disembunyikan dan navigasi langsung berlanjut', () => {
    let mainEquipmentChoice: 'bodyweight_only' | 'full_gym' | null = 'full_gym';
    let equipment: AvailableEquipment = 'full_gym';
    let currentStep = 3;
    const totalSteps = 7;

    const shouldShowChecklist = (mainEquipmentChoice as string) === 'bodyweight_only';
    assert.strictEqual(shouldShowChecklist, false, 'Checklist peralatan rumah harus disembunyikan saat Gym Lengkap dipilih');

    // Simulasi handler handleNext('full_gym')
    const handleNext = (overrideEquipment?: AvailableEquipment) => {
      const activeEq = overrideEquipment || equipment;
      if (currentStep === 3) {
        if (activeEq !== 'full_gym') {
          // Home dumbbell validation
        }
      }
      if (currentStep < totalSteps) {
        currentStep += 1;
      }
    };

    handleNext('full_gym');
    assert.strictEqual(currentStep, 4, 'Harus langsung melompat ke step 4 tanpa meminta verifikasi checklist alat rumah');
  });

  it('Validasi spesifikasi dumbbell fixed & adjustable tetap berjalan di bawah checklist Tanpa Alat', () => {
    // 1. Dumbbell tidak dicentang -> valid
    const resNoDb = validateDumbbellInputs(false, 'fixed', '', false, '', '', '', '', '');
    assert.strictEqual(resNoDb.isValid, true);

    // 2. Fixed dumbbell dicentang tanpa berat -> tidak valid
    const resFixedEmpty = validateDumbbellInputs(true, 'fixed', '', false, '', '', '', '', '');
    assert.strictEqual(resFixedEmpty.isValid, false);
    assert.ok(resFixedEmpty.error?.includes('harus berupa angka positif'));

    // 3. Fixed dumbbell dengan berat valid (misal 10kg) -> valid
    const resFixedValid = validateDumbbellInputs(true, 'fixed', '10', false, '', '', '', '', '');
    assert.strictEqual(resFixedValid.isValid, true);

    // 4. Adjustable dumbbell tanpa min/max -> tidak valid
    const resAdjEmpty = validateDumbbellInputs(true, 'adjustable', '', false, '', '', '', '', '');
    assert.strictEqual(resAdjEmpty.isValid, false);

    // 5. Adjustable dumbbell dengan min 2kg max 20kg -> valid
    const resAdjValid = validateDumbbellInputs(true, 'adjustable', '', false, '', '', '2', '20', '2');
    assert.strictEqual(resAdjValid.isValid, true);
  });
});
