import {
  calculateBMI,
  calculateWHtR,
  calculateUSNavyBodyFat,
  calculateSkinfoldBodyFat,
  calculateFullBodyComposition,
} from './bodyCompositionEngine';

console.log('--- STARTING BODY COMPOSITION ENGINE TESTS ---');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✅ PASS: ${testName}`);
  } else {
    console.error(`❌ FAIL: ${testName}`, detail || '');
  }
}

// TEST 1: BMI Calculation - Adult Normal
{
  const res = calculateBMI(70, 175, 25);
  assert(res.bmi === 22.9, 'BMI normal adult: 70kg, 175cm should be 22.9', `got: ${res.bmi}`);
  assert(res.category.includes('Normal'), 'BMI category should be Normal');
  assert(!res.isAdolescent, 'Adult should not be adolescent');
}

// TEST 2: BMI - Muscular Resistance Trained
{
  const res = calculateBMI(88, 175, 28, true);
  assert(res.bmi === 28.7, 'BMI muscular: 88kg, 175cm should be 28.7');
  assert(res.category.includes('Massa Bebas Lemak Tinggi'), 'Muscular user should have custom label instead of generic overweight label');
  assert(Boolean(res.note), 'Muscular user must have educational nuance note');
}

// TEST 3: BMI - Adolescent (< 18 y/o)
{
  const res = calculateBMI(55, 165, 15);
  assert(res.isAdolescent, 'Age 15 should be marked as adolescent');
  assert(res.category.includes('Remaja'), 'Adolescent should have adolescent growth classification');
}

// TEST 4: WHtR (Waist-to-Height Ratio)
{
  const resHealthy = calculateWHtR(76, 175);
  assert(resHealthy.ratio === 0.43, 'WHtR 76/175 should be 0.43');
  assert(resHealthy.category?.includes('Optimal') || false, 'WHtR 0.43 is optimal');

  const resHigh = calculateWHtR(95, 175);
  assert(resHigh.ratio === 0.54, 'WHtR 95/175 should be 0.54');
  assert(resHigh.category?.includes('Peningkatan Adipositas Sentral') || false, 'WHtR 0.54 indicates central adiposity');
}

// TEST 5: U.S. Navy Method - Men Benchmark
// Standard Navy benchmark: Height 178 cm (70.08 in), Waist 85 cm (33.46 in), Neck 38 cm (14.96 in)
// diffIn = 18.50 in.
// %BF = 86.010 * log10(18.50) - 70.041 * log10(70.08) + 36.76
// = 109.00 - 129.27 + 36.76 = ~16.5%
{
  const res = calculateUSNavyBodyFat({
    gender: 'male',
    age: 30,
    heightCm: 178,
    waistCm: 85,
    neckCm: 38,
  });
  assert(res.bodyFatPercent !== undefined, 'Navy Men should succeed');
  assert(res.bodyFatPercent! >= 16.0 && res.bodyFatPercent! <= 17.0, `Navy Men %BF should be ~16.5%, got ${res.bodyFatPercent}`);
}

// TEST 6: U.S. Navy Method - Women Benchmark
// Height 165 cm (64.96 in), Waist 68 cm (26.77 in), Neck 32 cm (12.60 in), Hip 90 cm (35.43 in)
// sumDiffIn = 26.77 + 35.43 - 12.60 = 49.60 in.
// %BF = 163.205 * log10(49.60) - 97.684 * log10(64.96) - 78.387 = ~21.3%
{
  const res = calculateUSNavyBodyFat({
    gender: 'female',
    age: 26,
    heightCm: 165,
    waistCm: 68,
    neckCm: 32,
    hipCm: 90,
  });
  assert(res.bodyFatPercent !== undefined, 'Navy Women should calculate successfully');
  assert(res.bodyFatPercent! >= 20.8 && res.bodyFatPercent! <= 21.8, `Navy Women result should be ~21.3%, got: ${res.bodyFatPercent}%`);
}

// TEST 7: Skinfold Caliper - Jackson & Pollock 3-Site Men
// Men 3 sites: Chest 12mm, Abdomen 18mm, Thigh 14mm -> S3 = 44mm, Age 28
// BD = 1.10938 - (0.0008267 * 44) + (0.0000016 * 1936) - (0.0002574 * 28)
// = 1.10938 - 0.0363748 + 0.0030976 - 0.0072072 = 1.0688956
// Siri %BF = (495 / 1.0688956) - 450 = 463.095 - 450 = 13.09% (~13.1%)
{
  const res = calculateSkinfoldBodyFat({
    protocol: 'jackson_pollock_3',
    gender: 'male',
    age: 28,
    skinfolds: {
      chestMm: 12,
      abdomenMm: 18,
      thighMm: 14,
    },
  });
  assert(res.bodyFatPercent !== undefined, 'Skinfold 3-site men calculated');
  assert(res.bodyFatPercent! >= 12.5 && res.bodyFatPercent! <= 13.5, `Skinfold Men %BF should be ~13.1%, got ${res.bodyFatPercent}`);
}

// TEST 8: Full Pipeline with Derived FFM and Fat Mass
{
  const full = calculateFullBodyComposition({
    method: 'practical_circumference',
    gender: 'male',
    age: 27,
    heightCm: 175,
    weightKg: 75,
    goal: 'muscle_building',
    isResistanceTrained: true,
    circumferences: {
      waistCm: 80,
      neckCm: 38,
    },
  });
  assert(full.success, 'Full pipeline should succeed');
  assert(full.metrics?.bodyFatPercent !== undefined, 'Body fat percent present');
  assert(full.metrics?.fatMassKg !== undefined, 'Fat mass kg present');
  assert(full.metrics?.fatFreeMassKg !== undefined, 'Fat free mass kg present');
  assert(Math.abs(full.metrics!.fatMassKg! + full.metrics!.fatFreeMassKg! - 75) < 0.2, 'Fat mass + FFM should equal total weight');
  assert(full.metrics?.fitnessInsights.length! > 0, 'Fitness insights generated');
}

// TEST 9: Invalid Input Rejection
{
  const invalid = calculateFullBodyComposition({
    method: 'practical_circumference',
    gender: 'male',
    age: 27,
    heightCm: 25, // Invalid height
    weightKg: 75,
    circumferences: {
      waistCm: 80,
      neckCm: 38,
    },
  });
  assert(!invalid.success, 'Should reject physiological impossible height');
}

// TEST 10: Deduplication of Body Composition Entry on Multiple Saves (Duplicate Key Prevention)
{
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

  const { StorageService } = await import('./storageService');
  StorageService.loginDemoUser();
  StorageService.selectPlan('premium');

  const mockEntry = {
    id: 'bc-onboard-1792945944192',
    date: '2026-10-25',
    timestamp: 1792945944192,
    weightKg: 70,
    heightCm: 175,
    age: 26,
    gender: 'male' as const,
    method: 'practical_circumference' as const,
    metrics: {
      bmi: 22.9,
      bmiCategory: 'Normal',
      bodyFatPercent: 16.5,
      bodyFatCategory: 'Optimal',
      fatMassKg: 11.5,
      fatFreeMassKg: 58.5,
      methodUsed: 'practical_circumference' as const,
      methodLabel: 'U.S. Navy',
      scientificReference: 'Hodgdon & Beckett (1984)',
      formulaDetails: 'Logarithmic circumference formula',
      isAdolescent: false,
      limitations: [],
      fitnessInsights: [],
    },
  };

  // Save the entry once
  StorageService.saveBodyCompositionEntry(mockEntry);
  const user1 = StorageService.getCurrentUser();
  const count1 = user1?.bodyCompositionHistory?.filter((e) => e.id === 'bc-onboard-1792945944192').length || 0;
  assert(count1 === 1, 'Entry with ID bc-onboard-1792945944192 saved once');

  // Save the entry again (simulating retaking assessment or re-submitting onboarding with same ID)
  StorageService.saveBodyCompositionEntry(mockEntry);
  const user2 = StorageService.getCurrentUser();
  const count2 = user2?.bodyCompositionHistory?.filter((e) => e.id === 'bc-onboard-1792945944192').length || 0;
  assert(count2 === 1, 'Duplicate ID bc-onboard-1792945944192 is not added twice, replaced in-place without duplicate keys');

  // Verify sanitization on getCurrentUser when raw localStorage contains duplicates
  const userObj = StorageService.getCurrentUser()!;
  userObj.bodyCompositionHistory = [mockEntry, mockEntry, mockEntry];
  localStorage.setItem('eazyfit_current_user', JSON.stringify(userObj));

  const sanitizedUser = StorageService.getCurrentUser();
  const count3 = sanitizedUser?.bodyCompositionHistory?.filter((e) => e.id === 'bc-onboard-1792945944192').length || 0;
  assert(count3 === 1, 'StorageService.getCurrentUser sanitizes corrupted duplicate entries down to exactly 1 unique item');
}

console.log(`\nTESTS COMPLETED: ${passedTests}/${totalTests} PASSED.`);
if (passedTests === totalTests) {
  console.log('🌟 ALL BODY COMPOSITION TESTS PASSED ACCURATELY!');
} else {
  process.exit(1);
}

