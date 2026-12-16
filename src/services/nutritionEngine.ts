import {
  ActivityLevel,
  TrainingIntensity,
  BmrCalculationResult,
  TdeeCalculationResult,
  MacronutrientTargets,
  FoodItemRecommendation,
  FoodCategory,
  DietaryPreference,
  CookingMethod,
  WeightState,
  FoodExtraIngredient,
  LoggedFoodItem,
  DailyMealLog,
  FoodIdentificationResult,
  NutritionDataSource,
  ProductCandidateOption,
  FoodAttributeProfile,
} from '../types/nutrition';
import { MuscleGrowthStrategy, WorkoutDuration } from '../types';
import {
  VETTED_FOOD_ITEMS,
  FOOD_COMPOSITION_DATABASE,
  FoodCompositionItem,
  COOKING_METHOD_MODIFIERS,
  STANDARD_EXTRAS_REGISTRY,
} from '../data/nutritionFoodRegistry';
import { computeIndividualizedCalorieSafetyBounds } from './nutritionSafetyGuard';
import { filterAndScoreFoods, FoodPersonalizationContext } from './mealPlanEngine';

/**
 * PENGALI AKTIVITAS HARIAN NON-OLAHRAGA (NEAT / Pekerjaan & Gaya Hidup di Luar Latihan)
 * Dipisahkan secara ketat dari sesi latihan terstruktur agar tidak terjadi double-counting
 * antara aktivitas sehari-hari (pekerjaan duduk vs pekerjaan fisik) dan frekuensi gym/olahraga.
 */
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { multiplier: number; labelId: string; labelEn: string; descId: string; descEn: string }> = {
  sedentary: {
    multiplier: 1.2,
    labelId: 'Sedenter / Kerja Duduk',
    labelEn: 'Sedentary (Desk Job)',
    descId: 'Mayoritas waktu duduk/di meja di luar jam olahraga (< 4.000 langkah/hari).',
    descEn: 'Mostly seated/desk work outside workout hours (< 4,000 steps/day).',
  },
  lightly_active: {
    multiplier: 1.3,
    labelId: 'Aktivitas Harian Ringan',
    labelEn: 'Lightly Active Lifestyle',
    descId: 'Kombinasi duduk, berdiri, dan jalan kaki ringan (~4.000–7.000 langkah/hari) di luar olahraga.',
    descEn: 'Mix of sitting, standing & light daily walking (~4,000–7,000 steps/day) outside workouts.',
  },
  moderately_active: {
    multiplier: 1.42,
    labelId: 'Aktivitas Harian Moderat',
    labelEn: 'Moderately Active Lifestyle',
    descId: 'Banyak berdiri, berjalan, atau mobilitas aktif (~7.000–10.000 langkah/hari) di luar olahraga.',
    descEn: 'Frequent standing, walking & active daily mobility (~7,000–10,000 steps/day) outside workouts.',
  },
  very_active: {
    multiplier: 1.55,
    labelId: 'Pekerjaan / Aktivitas Fisik Tinggi',
    labelEn: 'Very Active (Physical Work)',
    descId: 'Pekerjaan fisik berat atau bergerak aktif seharian (> 10.000–14.000 langkah/hari) di luar olahraga.',
    descEn: 'Physically demanding job or active movement all day (> 10,000–14,000 steps/day) outside workouts.',
  },
  extremely_active: {
    multiplier: 1.7,
    labelId: 'Aktivitas Fisik Ekstrem',
    labelEn: 'Extremely Active (Heavy Manual)',
    descId: 'Pekerjaan manual sangat berat sepanjang hari (> 14.000 langkah/hari) di luar olahraga.',
    descEn: 'Exceptionally heavy manual daily labor (> 14,000 steps/day) outside workouts.',
  },
};

const WORKOUT_DURATION_MINUTES_MAP: Record<WorkoutDuration, number> = {
  '20_30_min': 25,
  '30_45_min': 37.5,
  '45_60_min': 52.5,
};

const TRAINING_INTENSITY_NET_MET: Record<TrainingIntensity, number> = {
  light: 3.0,     // Latihan ringan / mobilitas / sirkuit pemula (~4.0 total MET - 1.0 resting)
  moderate: 3.8,  // Latihan beban / kalistenik terstruktur standar (~4.8 total MET - 1.0 resting)
  vigorous: 4.5,  // Latihan beban compound intensif / volume tinggi (~5.5 total MET - 1.0 resting)
};

/**
 * 1. PERHITUNGAN BASAL METABOLIC RATE (BMR)
 * Menggunakan Rumus Valid Terpublikasi dengan validasi input ketat:
 * - Standar: Mifflin-St Jeor (1990) - Akurasi teruji populasi luas (±5–10%)
 * - Lanjutan: Katch-McArdle (1996) - Menggunakan Massa Bebas Lemak (FFM) HANYA jika terukur valid & konsisten
 */
export function calculateBMR(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: 'male' | 'female' | 'other';
  fatFreeMassKg?: number;
  bodyFatPercent?: number;
}): BmrCalculationResult {
  const safeWeight =
    typeof params.weightKg === 'number' && Number.isFinite(params.weightKg) && params.weightKg >= 25 && params.weightKg <= 300
      ? params.weightKg
      : 68;
  const safeHeight =
    typeof params.heightCm === 'number' && Number.isFinite(params.heightCm) && params.heightCm >= 100 && params.heightCm <= 250
      ? params.heightCm
      : 170;
  const safeAge =
    typeof params.age === 'number' && Number.isFinite(params.age) && params.age >= 13 && params.age <= 95
      ? params.age
      : 25;
  const safeGender: 'male' | 'female' | 'other' =
    params.gender === 'female' || params.gender === 'other' ? params.gender : 'male';

  // Mifflin-St Jeor Formula:
  // Pria: +5 | Wanita: -161 | Lainnya: titik tengah (-78)
  const genderOffset = safeGender === 'female' ? -161 : safeGender === 'other' ? -78 : 5;
  const genderLabel =
    safeGender === 'female' ? 'Wanita' : safeGender === 'other' ? 'Netral' : 'Pria';
  const offsetText =
    genderOffset >= 0 ? `+ ${genderOffset}` : `- ${Math.abs(genderOffset)}`;

  const mifflinRaw = 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge + genderOffset;
  const mifflinStJeorBmr = Math.round(Math.max(800, mifflinRaw));

  let katchMcArdleBmr: number | undefined;
  let chosenBmr = mifflinStJeorBmr;
  let formulaUsed: 'mifflin_st_jeor' | 'katch_mcardle' = 'mifflin_st_jeor';
  let formulaExplanation = '';
  let scientificReference = '';

  const rawFfm = params.fatFreeMassKg;
  const validBf =
    typeof params.bodyFatPercent === 'number' &&
    Number.isFinite(params.bodyFatPercent) &&
    params.bodyFatPercent >= 4 &&
    params.bodyFatPercent <= 60
      ? params.bodyFatPercent
      : undefined;

  const isPhysiologicallyValidFfm =
    typeof rawFfm === 'number' &&
    Number.isFinite(rawFfm) &&
    rawFfm > 20 &&
    rawFfm <= safeWeight * 0.96 &&
    rawFfm >= safeWeight * 0.35 &&
    (validBf === undefined || Math.abs(rawFfm - safeWeight * (1 - validBf / 100)) <= 3.5);

  if (isPhysiologicallyValidFfm && rawFfm !== undefined) {
    // Katch-McArdle: BMR = 370 + (21.6 × LBM in kg)
    const katchRaw = 370 + 21.6 * rawFfm;
    katchMcArdleBmr = Math.round(Math.max(800, katchRaw));
    chosenBmr = katchMcArdleBmr;
    formulaUsed = 'katch_mcardle';
    formulaExplanation = `Dihitung menggunakan formula Katch-McArdle (370 + 21.6 × ${rawFfm.toFixed(1)} kg Massa Bebas Lemak) = ${katchMcArdleBmr} kkal. Formula ini digunakan karena tersedia data komposisi tubuh yang valid dan konsisten dengan berat badan saat ini.`;
    scientificReference = 'Katch, F.I. & McArdle, W.D. (1996) / Cunningham (1980)';
  } else {
    formulaExplanation = `Dihitung menggunakan formula Mifflin-St Jeor (${genderLabel}: 10×${safeWeight}kg + 6.25×${safeHeight}cm - 5×${safeAge}thn ${offsetText}) = ${mifflinStJeorBmr} kkal. Ini adalah energi minimum mutlak yang dibutuhkan organ vital tubuh Anda saat istirahat total.`;
    scientificReference = 'Mifflin, M.D., St Jeor, S.T., et al. (1990). The American Journal of Clinical Nutrition.';
  }

  return {
    mifflinStJeorBmr,
    katchMcArdleBmr,
    chosenBmr,
    formulaUsed,
    formulaExplanation,
    scientificReference,
  };
}

/**
 * 2. PERHITUNGAN TOTAL DAILY ENERGY EXPENDITURE (TDEE) — BEBAS DOUBLE-COUNTING
 * Memisahkan secara tegas dua komponen pengeluaran energi:
 * A. Non-Exercise Baseline (NEAT & Pekerjaan Harian): BMR × M_NEAT(activityLevel)
 * B. Exercise Activity Thermogenesis (EAT): Rata-rata harian dari sesi latihan terstruktur
 *    berdasarkan frekuensi mingguan (0–7 hari), durasi sesi, dan intensitas bersih (Net MET × BMR/24).
 */
export function calculateTDEE(params: {
  bmr: number;
  activityLevel?: ActivityLevel;
  trainingDaysPerWeek?: number;
  preferredDuration?: WorkoutDuration;
  sessionDurationMinutes?: number;
  trainingIntensity?: TrainingIntensity;
}): TdeeCalculationResult {
  const safeBmr =
    typeof params.bmr === 'number' && Number.isFinite(params.bmr) && params.bmr > 0
      ? Math.max(800, Math.min(5000, Math.round(params.bmr)))
      : 1600;

  const rawDays = params.trainingDaysPerWeek;
  const trainingDaysPerWeek =
    rawDays === undefined
      ? 3
      : typeof rawDays === 'number' && Number.isFinite(rawDays)
      ? Math.max(0, Math.min(7, Math.round(rawDays)))
      : 0;

  // Jangan pernah mengasumsikan pengguna gym otomatis memiliki aktivitas harian tinggi.
  // Jika activityLevel belum dipilih, gunakan baseline netral 'lightly_active'.
  const resolvedLevel: ActivityLevel =
    params.activityLevel && params.activityLevel in ACTIVITY_MULTIPLIERS
      ? params.activityLevel
      : 'lightly_active';

  const multiplierData = ACTIVITY_MULTIPLIERS[resolvedLevel];
  const multiplier = multiplierData.multiplier;
  const nonExerciseTdee = Math.round(safeBmr * multiplier);

  const resolvedIntensity: TrainingIntensity =
    params.trainingIntensity === 'light' || params.trainingIntensity === 'vigorous'
      ? params.trainingIntensity
      : 'moderate';

  let sessionDurationMinutes = 0;
  if (trainingDaysPerWeek > 0) {
    if (typeof params.sessionDurationMinutes === 'number' && Number.isFinite(params.sessionDurationMinutes)) {
      sessionDurationMinutes = Math.max(0, Math.min(180, params.sessionDurationMinutes));
    } else if (params.preferredDuration && params.preferredDuration in WORKOUT_DURATION_MINUTES_MAP) {
      sessionDurationMinutes = WORKOUT_DURATION_MINUTES_MAP[params.preferredDuration];
    } else {
      sessionDurationMinutes = WORKOUT_DURATION_MINUTES_MAP['30_45_min'];
    }
  }

  // 1 MET ≈ RMR per jam (BMR / 24). Karena 1.0 MET istirahat sudah tercakup di BMR/NEAT,
  // hanya Net MET latihan yang ditambahkan agar energi istirahat tidak dihitung ganda.
  const netMet = TRAINING_INTENSITY_NET_MET[resolvedIntensity];
  const hourlyRmr = safeBmr / 24;
  const exerciseSessionCalories =
    trainingDaysPerWeek > 0 && sessionDurationMinutes > 0
      ? Math.round(hourlyRmr * netMet * (sessionDurationMinutes / 60))
      : 0;
  const exerciseDailyCalories =
    trainingDaysPerWeek > 0 && exerciseSessionCalories > 0
      ? Math.round((exerciseSessionCalories * trainingDaysPerWeek) / 7)
      : 0;

  const estimatedTdee = Math.max(safeBmr, nonExerciseTdee + exerciseDailyCalories);

  const workoutSummary =
    trainingDaysPerWeek > 0 && exerciseDailyCalories > 0
      ? `ditambah rata-rata harian latihan terstruktur ~${exerciseDailyCalories} kkal/hari (${trainingDaysPerWeek} sesi/minggu × ~${Math.round(sessionDurationMinutes)} menit @ ~${exerciseSessionCalories} kkal bersih/sesi)`
      : `tanpa tambahan kalori olahraga terstruktur (0 sesi latihan/minggu)`;

  const explanation = `TDEE sebesar ~${estimatedTdee} kkal/hari dihitung dari baseline aktivitas harian di luar latihan ${nonExerciseTdee} kkal/hari (BMR ${safeBmr} × ${multiplier} · ${multiplierData.labelId}) ${workoutSummary} tanpa penghitungan ganda.`;

  const limitationsNote =
    'PENTING: BMR dan TDEE adalah estimasi matematis berbasis populasi klinis, bukan kalorimetri gas laboratorium. Kebutuhan energi harian aktual dapat bervariasi ±5–10% tergantung efisiensi metabolik individu, kualitas tidur, dan fluktuasi aktivitas harian.';

  return {
    bmr: safeBmr,
    activityLevel: resolvedLevel,
    activityMultiplier: multiplier,
    nonExerciseTdee,
    exerciseDailyCalories,
    exerciseSessionCalories,
    sessionDurationMinutes,
    trainingIntensity: resolvedIntensity,
    estimatedTdee,
    trainingDaysPerWeek,
    explanation,
    limitationsNote,
  };
}

/**
 * 3. PERHITUNGAN TARGET NUTRISI HARIAN LENGKAP & KONSISTEN
 * Menghubungkan target kalori dan makronutrien (Protein, Karbohidrat, Lemak)
 * dengan strategi pembentukan tubuh (Bulking, Lean Gain, Cutting, Body Recomposition).
 * KONSISTENSI FORMULA MUTLAK:
 * Total Kalori = (Protein gram × 4) + (Karbohidrat gram × 4) + (Lemak gram × 9)
 */
export function calculateMacronutrientTargets(params: {
  weightKg: number;
  tdee: number;
  strategy: MuscleGrowthStrategy;
  lang?: string;
  heightCm?: number;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  bodyFatPercent?: number;
  fatFreeMassKg?: number;
  targetWeightKg?: number;
  level?: 'beginner' | 'intermediate' | 'advanced';
  trainingExperience?: 'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y';
  daysPerWeek?: number;
  activityLevel?: ActivityLevel;
  bmr?: number;
  isPaused?: boolean;
  safetyPauseReason?: string;
}): MacronutrientTargets {
  const {
    weightKg,
    tdee,
    strategy,
    lang = 'id',
    heightCm,
    age,
    gender = 'male',
    bodyFatPercent,
    fatFreeMassKg,
    targetWeightKg,
    level,
    trainingExperience,
    daysPerWeek,
    activityLevel,
    bmr,
    isPaused = false,
    safetyPauseReason,
  } = params;
  const isEn = lang === 'en';
  if (isPaused) {
    return {
      dailyCalories: 0,
      caloricDelta: 0,
      strategy,
      strategyTitle: strategy,
      proteinGrams: 0,
      proteinCalories: 0,
      proteinPercentage: 0,
      proteinPerKg: 0,
      carbGrams: 0,
      carbCalories: 0,
      carbPercentage: 0,
      fatGrams: 0,
      fatCalories: 0,
      fatPercentage: 0,
      recommendedWaterMl: 0,
      balanceNote:
        safetyPauseReason ||
        (isEn
          ? 'Nutrition calculation paused until profile biometrics are confirmed.'
          : 'Perhitungan nutrisi dihentikan sementara hingga data profil dikonfirmasi.'),
      personalizationSummary: safetyPauseReason,
      isPaused: true,
      safetyPauseReason,
    };
  }
  const safeWeight =
    typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg > 0
      ? Math.max(35, Math.min(300, weightKg))
      : 65;
  const safeTdee =
    typeof tdee === 'number' && Number.isFinite(tdee) && tdee > 0
      ? Math.max(1200, Math.round(tdee))
      : 2000;
  const isMale = gender !== 'female';

  const validBf =
    typeof bodyFatPercent === 'number' && Number.isFinite(bodyFatPercent) && bodyFatPercent >= 4 && bodyFatPercent <= 60
      ? bodyFatPercent
      : undefined;
  const validLbm =
    typeof fatFreeMassKg === 'number' &&
    Number.isFinite(fatFreeMassKg) &&
    fatFreeMassKg > 20 &&
    fatFreeMassKg <= safeWeight * 0.96 &&
    (validBf === undefined || Math.abs((1 - fatFreeMassKg / safeWeight) * 100 - validBf) <= 5)
      ? fatFreeMassKg
      : validBf !== undefined
      ? Number((safeWeight * (1 - validBf / 100)).toFixed(1))
      : undefined;

  const weightDelta =
    typeof targetWeightKg === 'number' && Number.isFinite(targetWeightKg) && targetWeightKg > 25
      ? targetWeightKg - safeWeight
      : 0;
  const isBeginner =
    level === 'beginner' || trainingExperience === 'beginner_under_6m';
  const isAdvanced =
    level === 'advanced' || trainingExperience === 'above_2y';
  const freq =
    typeof daysPerWeek === 'number' && Number.isFinite(daysPerWeek) && daysPerWeek > 0
      ? daysPerWeek
      : 3;

  // Determine physiological BF & BMI context when measured
  const isLeanBf = validBf !== undefined ? (isMale ? validBf < 14 : validBf < 22) : false;
  const isElevatedBf = validBf !== undefined ? (isMale ? validBf > 22 : validBf > 30) : false;
  const validHeightCm =
    typeof heightCm === 'number' && Number.isFinite(heightCm) && heightCm > 100
      ? heightCm
      : undefined;
  const bmi =
    validHeightCm !== undefined
      ? safeWeight / Math.pow(validHeightCm / 100, 2)
      : undefined;

  // Clinical Adjusted Reference Weight for overweight/obese profiles (prevents prescribing extreme macros off excess adipose mass)
  const idealWeightKg =
    validHeightCm !== undefined ? 24 * Math.pow(validHeightCm / 100, 2) : undefined;
  const effectiveWeightKg =
    idealWeightKg !== undefined && bmi !== undefined && bmi > 25 && safeWeight > idealWeightKg
      ? Number((idealWeightKg + 0.35 * (safeWeight - idealWeightKg)).toFixed(1))
      : safeWeight;
  const isElevatedBodyFatContext = isElevatedBf || (bmi !== undefined && bmi >= 27);

  let rawCaloricDelta = 0;
  let strategyTitle = '';
  let proteinPerKgRef = 1.9;
  let lbmProteinMultiplier = 2.2;
  let fatPercentOfTotal = 0.24;
  let maxProteinCalorieShare = 0.35;
  let minCarbCalorieShare = 0.25;

  const safetyBounds = computeIndividualizedCalorieSafetyBounds({
    bmr: typeof bmr === 'number' && Number.isFinite(bmr) && bmr > 0 ? bmr : Math.round(safeTdee / 1.35),
    tdee: safeTdee,
    age: typeof age === 'number' && Number.isFinite(age) ? age : 25,
    gender,
    bmi,
    strategy,
  });

  switch (strategy) {
    case 'bulking': {
      strategyTitle = isEn ? 'Bulking (Hypertrophy Surplus)' : 'Bulking (Surplus Hipertrofi)';
      // Scale surplus proportionally to TDEE, experience, body fat, and weight intention (never blind +400 for everyone)
      const baseSurplus = Math.round(safeTdee * (isAdvanced ? 0.14 : isBeginner ? 0.16 : 0.15));
      let adjustedSurplus = baseSurplus;
      if (isElevatedBf) adjustedSurplus -= 75;
      if (weightDelta >= 6) adjustedSurplus += 45;
      if (bmi !== undefined && bmi < 19) adjustedSurplus += 50;
      if (freq >= 5) adjustedSurplus += 35;
      rawCaloricDelta = Math.max(150, Math.min(safetyBounds.maxSafeSurplusKcal, Math.round(adjustedSurplus / 10) * 10));

      lbmProteinMultiplier = 2.15;
      proteinPerKgRef = isLeanBf ? 1.9 : isElevatedBf ? 1.75 : 1.8;
      fatPercentOfTotal = freq >= 5 || activityLevel === 'very_active' || activityLevel === 'extremely_active' ? 0.22 : 0.24;
      maxProteinCalorieShare = 0.32;
      minCarbCalorieShare = 0.30;
      break;
    }
    case 'lean_gain': {
      strategyTitle = isEn ? 'Lean Gain (Clean Hypertrophy)' : 'Lean Gain (Otot Bersih)';
      const baseSurplus = Math.round(safeTdee * (isAdvanced ? 0.085 : 0.1));
      let adjustedSurplus = baseSurplus;
      if (isElevatedBf) adjustedSurplus -= 40;
      if (freq >= 4) adjustedSurplus += 25;
      rawCaloricDelta = Math.max(120, Math.min(safetyBounds.maxSafeSurplusKcal, Math.round(adjustedSurplus / 10) * 10));

      lbmProteinMultiplier = 2.25;
      proteinPerKgRef = isBeginner ? 1.85 : isElevatedBf ? 1.85 : 2.0;
      fatPercentOfTotal = freq >= 5 ? 0.22 : 0.24;
      maxProteinCalorieShare = 0.34;
      minCarbCalorieShare = 0.30;
      break;
    }
    case 'cutting': {
      strategyTitle = isEn ? 'Cutting (Fat Reduction & Retention)' : 'Cutting (Pengurangan Lemak & Retensi Otot)';
      if (safetyBounds.neutralizeDeficit) {
        // Underweight or non-overweight youth: neutralize calorie deficit to maintenance safety level
        rawCaloricDelta = 0;
      } else {
        // Individualized deficit: never force aggressive -450 on light, lean, or low-TDEE users
        let deficitRatio = 0.16;
        if (isElevatedBf || (bmi !== undefined && bmi >= 27) || weightDelta <= -8) {
          deficitRatio = 0.2;
        } else if (isLeanBf || safeWeight <= 58 || safeTdee <= 1850 || isBeginner) {
          deficitRatio = 0.125;
        }
        if (activityLevel === 'sedentary' && safeTdee < 1800) {
          deficitRatio = Math.min(deficitRatio, 0.13);
        }
        const computedDeficit = Math.round((safeTdee * deficitRatio) / 10) * 10;
        const clampedDeficit = Math.max(
          Math.min(180, safetyBounds.maxSafeDeficitKcal),
          Math.min(safetyBounds.maxSafeDeficitKcal, computedDeficit)
        );
        rawCaloricDelta = -clampedDeficit;
      }

      lbmProteinMultiplier = 2.4;
      proteinPerKgRef = isLeanBf ? 2.2 : isElevatedBodyFatContext ? 1.85 : 2.15;
      fatPercentOfTotal = 0.25;
      maxProteinCalorieShare = 0.38;
      minCarbCalorieShare = 0.22;
      break;
    }
    case 'body_recomposition':
    default: {
      strategyTitle = isEn ? 'Body Recomposition (Maintenance)' : 'Body Recomposition (Rekomposisi Tubuh)';
      // Individualized slight maintenance adjustment based on BF% & weight direction
      let delta = 0;
      if ((isElevatedBf || weightDelta <= -1.5) && !safetyBounds.neutralizeDeficit) {
        delta = -Math.min(
          safetyBounds.maxSafeDeficitKcal,
          Math.min(150, Math.max(60, Math.round((safeTdee * 0.05) / 10) * 10))
        );
      } else if ((isLeanBf || weightDelta >= 1.5) && freq >= 4) {
        delta = Math.min(
          safetyBounds.maxSafeSurplusKcal,
          Math.min(100, Math.max(50, Math.round((safeTdee * 0.03) / 10) * 10))
        );
      }
      rawCaloricDelta = delta;

      lbmProteinMultiplier = 2.3;
      proteinPerKgRef = isElevatedBodyFatContext ? 1.85 : 2.0;
      fatPercentOfTotal = 0.24;
      maxProteinCalorieShare = 0.36;
      minCarbCalorieShare = 0.25;
      break;
    }
  }

  // Daily Calories Target (Fixed budget bounded by individualized Safety Guard, never altered by macro rounding)
  const targetDailyCalories = Math.min(
    safetyBounds.maxSafeCalories,
    Math.max(safetyBounds.minSafeCalories, Math.round(safeTdee + rawCaloricDelta))
  );

  // Minimum carbohydrate reservation so glycemic/training performance never collapses
  const minCarbGrams = Math.max(50, Math.round((targetDailyCalories * minCarbCalorieShare) / 4));

  // Fat physiological bounds based on calorie budget and reference body weight
  const minFatFromCalories = Math.max(30, Math.ceil((targetDailyCalories * 0.20) / 9));
  const minFatFromWeightBudget = Math.min(
    Math.floor((targetDailyCalories * 0.275) / 9),
    Math.ceil(effectiveWeightKg * 0.8)
  );
  let minFatGrams = Math.max(minFatFromCalories, minFatFromWeightBudget);
  const maxFatGrams = Math.max(
    minFatGrams + 4,
    Math.floor((targetDailyCalories * 0.35) / 9)
  );

  // 1. Protein Calculation (4 kcal / gram):
  // Scale by LBM when measured or Clinical Reference Weight, bounded cleanly within the fixed calorie budget
  const physiologicalProteinRaw =
    validLbm !== undefined
      ? Math.round(validLbm * lbmProteinMultiplier)
      : Math.round(effectiveWeightKg * proteinPerKgRef);
  const minProteinFromWeight = Math.max(
    50,
    Math.min(
      Math.floor((targetDailyCalories * maxProteinCalorieShare) / 4),
      Math.ceil(effectiveWeightKg * 1.6)
    )
  );
  const maxProteinFromShare = Math.max(
    50,
    Math.floor((targetDailyCalories * maxProteinCalorieShare) / 4)
  );
  const maxProteinFromBudget = Math.max(
    50,
    Math.floor((targetDailyCalories - minFatGrams * 9 - minCarbGrams * 4) / 4)
  );
  let proteinGrams = Math.max(
    minProteinFromWeight,
    Math.min(
      physiologicalProteinRaw,
      Math.round(effectiveWeightKg * 2.4),
      maxProteinFromShare
    )
  );
  proteinGrams = Math.max(50, Math.min(proteinGrams, maxProteinFromBudget));

  // 2. Fat Calculation (9 kcal / gram) + Exact Modular Energy Conservation:
  // Since 4P + 4C === 0 (mod 4) and 9F === F (mod 4),
  // exact integer solution (4P + 4C + 9F === targetDailyCalories) holds iff fatGrams % 4 === targetDailyCalories % 4.
  const targetFatFromPercent = Math.round((targetDailyCalories * fatPercentOfTotal) / 9);
  const desiredFatGrams = Math.max(
    minFatGrams,
    Math.min(maxFatGrams, Math.max(targetFatFromPercent, minFatFromWeightBudget))
  );

  const remMod4 = targetDailyCalories % 4;
  let maxFatAllowedByBudget = Math.min(
    maxFatGrams,
    Math.floor((targetDailyCalories - proteinGrams * 4 - minCarbGrams * 4) / 9)
  );

  if (maxFatAllowedByBudget < minFatGrams) {
    proteinGrams = Math.max(
      50,
      Math.floor((targetDailyCalories - minFatGrams * 9 - minCarbGrams * 4) / 4)
    );
    maxFatAllowedByBudget = Math.min(
      maxFatGrams,
      Math.floor((targetDailyCalories - proteinGrams * 4 - minCarbGrams * 4) / 9)
    );
  }

  // Ensure an interval of width >= 3 exists inside [minFatGrams, maxFatAllowedByBudget] for guaranteed mod-4 fit
  if (maxFatAllowedByBudget - minFatGrams < 3) {
    const neededFatCalories = (minFatGrams + 3) * 9;
    const proteinCap = Math.max(
      50,
      Math.floor((targetDailyCalories - neededFatCalories - minCarbGrams * 4) / 4)
    );
    if (proteinCap < proteinGrams) {
      proteinGrams = proteinCap;
      maxFatAllowedByBudget = Math.min(
        maxFatGrams,
        Math.floor((targetDailyCalories - proteinGrams * 4 - minCarbGrams * 4) / 9)
      );
    }
    if (maxFatAllowedByBudget - minFatGrams < 3) {
      minFatGrams = Math.max(30, maxFatAllowedByBudget - 3);
    }
  }

  const clampedFatCenter = Math.max(
    minFatGrams,
    Math.min(maxFatAllowedByBudget, desiredFatGrams)
  );
  let fatGrams = clampedFatCenter;
  for (const offset of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const candidate = clampedFatCenter + offset;
    if (
      candidate >= minFatGrams &&
      candidate <= maxFatAllowedByBudget &&
      candidate % 4 === remMod4
    ) {
      fatGrams = candidate;
      break;
    }
  }

  // Fallback exact search across full valid fat range if offset did not match
  if (fatGrams % 4 !== remMod4) {
    for (let candidate = minFatGrams; candidate <= maxFatAllowedByBudget; candidate++) {
      if (candidate % 4 === remMod4) {
        fatGrams = candidate;
        break;
      }
    }
  }

  const proteinCalories = proteinGrams * 4;
  const fatCalories = fatGrams * 9;

  // 3. Carbohydrate Calculation (4 kcal / gram) — receives exact remaining calories from fixed targetDailyCalories
  const remainingCarbCalories = Math.max(0, targetDailyCalories - proteinCalories - fatCalories);
  const carbGrams = Math.round(remainingCarbCalories / 4);
  const carbCalories = carbGrams * 4;

  // Exact whole-number energy balance — strictly equal to targetDailyCalories
  const balancedTotalCalories = proteinCalories + carbCalories + fatCalories;
  const caloricDelta = balancedTotalCalories - safeTdee;

  const proteinPercentage = Math.round((proteinCalories / balancedTotalCalories) * 100);
  const carbPercentage = Math.round((carbCalories / balancedTotalCalories) * 100);
  const fatPercentage = 100 - proteinPercentage - carbPercentage;

  // Hydration calculation: 35ml per kg bodyweight + 500ml on workout baseline
  const recommendedWaterMl = Math.round(safeWeight * 35 + 500);

  const personalizationContextBits: string[] = [];
  if (validBf !== undefined) {
    personalizationContextBits.push(
      isEn ? `${validBf.toFixed(1)}% body fat (LBM-calibrated)` : `BF ${validBf.toFixed(1)}% (terkalibrasi LBM)`
    );
  }
  if (freq) {
    personalizationContextBits.push(
      isEn ? `${freq}d/wk training` : `latihan ${freq} hr/mgg`
    );
  }
  const personalizationSummary = isEn
    ? `Individualized from ${safeWeight}kg, ${safeTdee} kcal TDEE${personalizationContextBits.length ? ` (${personalizationContextBits.join(', ')})` : ''} · delta ${caloricDelta >= 0 ? `+${caloricDelta}` : caloricDelta} kcal.`
    : `Dikalibrasi personal untuk BB ${safeWeight} kg, TDEE ${safeTdee} kkal${personalizationContextBits.length ? ` (${personalizationContextBits.join(', ')})` : ''} · delta ${caloricDelta >= 0 ? `+${caloricDelta}` : caloricDelta} kkal.`;

  const balanceNote = isEn
    ? `Verified Macronutrient Balance: ${proteinGrams}g Protein (${proteinCalories} kcal) + ${carbGrams}g Carbs (${carbCalories} kcal) + ${fatGrams}g Fat (${fatCalories} kcal) = ${balancedTotalCalories} kcal/day.`
    : `Keseimbangan Makronutrien Terverifikasi: ${proteinGrams}g Protein (${proteinCalories} kkal) + ${carbGrams}g Karbohidrat (${carbCalories} kkal) + ${fatGrams}g Lemak (${fatCalories} kkal) = ${balancedTotalCalories} kkal/hari.`;

  return {
    dailyCalories: balancedTotalCalories,
    caloricDelta,
    strategy,
    strategyTitle,
    proteinGrams,
    proteinCalories,
    proteinPercentage,
    proteinPerKg: parseFloat((proteinGrams / safeWeight).toFixed(1)),
    carbGrams,
    carbCalories,
    carbPercentage,
    fatGrams,
    fatCalories,
    fatPercentage,
    recommendedWaterMl,
    balanceNote,
    personalizationSummary,
  };
}

/**
 * Filter dan kurasi rekomendasi makanan berdasarkan kategori, preferensi, negara asal,
 * prioritas halal, alergi, makanan yang tidak disukai, anggaran, dan target fisik pengguna
 */
export function getFilteredFoodRecommendations(
  category?: FoodCategory,
  preference: DietaryPreference = 'all',
  options?: FoodPersonalizationContext
): FoodItemRecommendation[] {
  if (!options) {
    return VETTED_FOOD_ITEMS.filter((item) => {
      if (category && item.category !== category) return false;
      if (preference === 'budget_friendly' && !item.isBudgetFriendly) return false;
      if (preference === 'plant_based' && !item.dietaryTags.includes('Plant-Based')) return false;
      if (preference === 'high_protein' && !item.dietaryTags.some((t) => t.toLowerCase().includes('protein'))) return false;
      if (preference === 'clean_eating' && !item.dietaryTags.some((t) => t.toLowerCase().includes('clean') || t.toLowerCase().includes('rendah lemak'))) return false;
      return true;
    });
  }

  return filterAndScoreFoods({
    ...options,
    category,
    dietaryPreference: preference,
  }).map((entry) => entry.food);
}

/**
 * 4. PERHITUNGAN DETERMINISTIK NUTRISI ITEM MAKANAN (HYBRID ENGINE)
 * Menghitung nilai gizi dengan presisi matematis tanpa halusinasi AI:
 * - Menimbang status mentah vs matang
 * - Memperhitungkan serapan metode memasak
 * - Mengintegrasikan bahan tambahan (minyak, mentega, tepung, saus)
 * - Mencegah penghitungan ganda antara bahan utama dan bahan tambahan
 */
export function calculateFoodItemNutrition(params: {
  foodKey?: string;
  foodName?: string;
  weightGrams: number;
  cookingMethod: CookingMethod;
  weightState: WeightState;
  extras?: FoodExtraIngredient[];
  customNutrientsPer100g?: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
  };
  dataSource?: NutritionDataSource;
  itemKind?: 'food' | 'beverage';
  isPreparedNutritionIncluded?: boolean;
}): {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  isEstimated: boolean;
  confidence: 'high' | 'medium' | 'low';
  estimationNote: string;
} {
  const {
    foodKey,
    foodName = '',
    weightGrams,
    cookingMethod = 'rebus',
    weightState = 'cooked',
    extras = [],
    customNutrientsPer100g,
    dataSource,
    itemKind,
    isPreparedNutritionIncluded,
  } = params;

  const validWeight = Math.max(1, weightGrams);
  const factor = validWeight / 100;

  let baseNutrients = {
    caloriesKcal: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };
  let isEstimated = false;
  let confidence: 'high' | 'medium' | 'low' = 'high';
  let estimationNote = '';

  // 1. Dapatkan profil per 100g/100ml dari database komposisi pangan terverifikasi (BrandLabel / TKPI / USDA)
  let foundFood: FoodCompositionItem | undefined;
  if (foodKey && FOOD_COMPOSITION_DATABASE[foodKey]) {
    foundFood = FOOD_COMPOSITION_DATABASE[foodKey];
  } else if (!customNutrientsPer100g && foodName.trim()) {
    // Gunakan pencocokan terstruktur agar varian produk berbeda tidak pernah tertukar
    const matched = findMatchingFoodItem(foodName);
    if (matched) {
      foundFood = matched.item;
    }
  }

  if (foundFood) {
    const profile = weightState === 'raw' ? foundFood.raw : foundFood.cooked;
    baseNutrients = {
      caloriesKcal: profile.caloriesKcal * factor,
      proteinG: profile.proteinG * factor,
      carbsG: profile.carbsG * factor,
      fatG: profile.fatG * factor,
      fiberG: (profile.fiberG || 0) * factor,
    };
    isEstimated = false;
    confidence = 'high';
    const unitHint = foundFood.isBeverage
      ? 'basis per 100 ml'
      : weightState === 'raw'
      ? 'kondisi mentah'
      : 'kondisi matang';
    const sourceText =
      foundFood.source === 'BrandLabel'
        ? 'Label nutrisi resmi produk'
        : `Referensi resmi ${foundFood.source}`;
    estimationNote = `${sourceText} (${unitHint}).`;
  } else if (customNutrientsPer100g) {
    baseNutrients = {
      caloriesKcal: customNutrientsPer100g.caloriesKcal * factor,
      proteinG: customNutrientsPer100g.proteinG * factor,
      carbsG: customNutrientsPer100g.carbsG * factor,
      fatG: customNutrientsPer100g.fatG * factor,
      fiberG: (customNutrientsPer100g.fiberG || 0) * factor,
    };
    if (dataSource === 'manual_entry') {
      isEstimated = false;
      confidence = 'high';
      estimationNote = 'Input manual sesuai label nutrisi kemasan.';
    } else {
      isEstimated = true;
      confidence = 'medium';
      estimationNote = 'Estimasi AI (periksa kembali dengan label kemasan bila tersedia).';
    }
  } else {
    // Estimasi fallback defensif jika belum ada referensi
    baseNutrients = {
      caloriesKcal: 150 * factor,
      proteinG: 8 * factor,
      carbsG: 16 * factor,
      fatG: 6 * factor,
      fiberG: 1.5 * factor,
    };
    isEstimated = true;
    confidence = 'low';
    estimationNote = 'Data belum tersedia di pustaka baku TKPI/USDA; dihitung menggunakan estimasi populasi makanan campuran (±15%).';
  }

  // Khusus Minuman dan Air Putih Hidrasi
  const isBeverage = Boolean(
    itemKind === 'beverage' ||
      foundFood?.isBeverage ||
      foundFood?.category === 'beverage' ||
      foundFood?.category === 'hydration'
  );
  const isPureWater = Boolean(foundFood?.isWaterHydration || foodKey === 'air_putih');

  if (isPureWater) {
    return {
      caloriesKcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: 0,
      isEstimated: false,
      confidence: 'high',
      estimationNote: 'Air putih murni (0 kkal, 0g makronutrien). Masuk ke total hidrasi harian.',
    };
  }

  // 2. Modifikasi Metode Memasak (DETERMINISTIK & ANTI DOUBLE-COUNTING)
  // Catatan: Minuman dan makanan yang nilai gizinya sudah mencakup minyak/bumbu olahan (isPreparedNutritionIncluded)
  // tidak ditambahkan ulang serapan minyak/tepung metode masak agar tidak terjadi double counting.
  let methodAddedFat = 0;
  let methodAddedCarbs = 0;
  let methodAddedProtein = 0;
  const preparedAlreadyIncluded = Boolean(
    isPreparedNutritionIncluded ?? foundFood?.isPreparedNutritionIncluded
  );

  if (!isBeverage && !preparedAlreadyIncluded) {
    const hasUserLoggedOil = extras.some((e) => e.type === 'oil');
    const hasUserLoggedButter = extras.some((e) => e.type === 'butter');
    const hasUserLoggedFlour = extras.some((e) => e.type === 'flour');

    const methodRules = COOKING_METHOD_MODIFIERS[cookingMethod] || COOKING_METHOD_MODIFIERS.other;

    // Jika metode adalah goreng biasa / tumis, dan pengguna TIDAK mencatat minyak terpisah, terapkan serapan wajar
    if (!hasUserLoggedOil) {
      if (cookingMethod === 'goreng') {
        methodAddedFat += methodRules.addedOilGramsPer100g * factor;
      } else if (cookingMethod === 'tumis') {
        methodAddedFat += methodRules.addedOilGramsPer100g * factor;
      }
    }

    // Jika metode goreng tepung / krispi:
    if (cookingMethod === 'goreng_tepung') {
      if (!hasUserLoggedOil) {
        methodAddedFat += methodRules.addedOilGramsPer100g * factor;
      }
      if (!hasUserLoggedFlour) {
        methodAddedCarbs += methodRules.addedFlourCarbsPer100g * factor;
        methodAddedProtein += methodRules.addedFlourProteinPer100g * factor;
      }
    }

    // Jika metode goreng mentega:
    if (cookingMethod === 'goreng_mentega') {
      if (!hasUserLoggedButter) {
        methodAddedFat += methodRules.butterFatGramsPer100g * factor;
      }
    }
  }

  // 3. Tambahkan Nilai Gizi Bahan Tambahan yang Dicatat Pengguna
  let extrasCalories = 0;
  let extrasProtein = 0;
  let extrasCarbs = 0;
  let extrasFat = 0;
  let extrasFiber = 0;

  for (const extra of extras) {
    extrasCalories += extra.caloriesKcal || 0;
    extrasProtein += extra.proteinG || 0;
    extrasCarbs += extra.carbsG || 0;
    extrasFat += extra.fatG || 0;
    extrasFiber += extra.fiberG || 0;
  }

  // 4. Agregasi Total Nutrisi dengan Konsistensi Energi Mutlak
  const totalProtein = parseFloat((baseNutrients.proteinG + methodAddedProtein + extrasProtein).toFixed(1));
  const totalCarbs = parseFloat((baseNutrients.carbsG + methodAddedCarbs + extrasCarbs).toFixed(1));
  const totalFat = parseFloat((baseNutrients.fatG + methodAddedFat + extrasFat).toFixed(1));
  const totalFiber = parseFloat((baseNutrients.fiberG + extrasFiber).toFixed(1));

  // Total kalori dihitung dari hukum termodinamika makronutrien: (P×4) + (C×4) + (F×9)
  const exactCalculatedCalories = Math.round(totalProtein * 4 + totalCarbs * 4 + totalFat * 9);

  return {
    caloriesKcal: Math.max(0, exactCalculatedCalories),
    proteinG: Math.max(0, totalProtein),
    carbsG: Math.max(0, totalCarbs),
    fatG: Math.max(0, totalFat),
    fiberG: Math.max(0, totalFiber),
    isEstimated,
    confidence,
    estimationNote,
  };
}

function matchesFoodAlias(text: string, alias: string): boolean {
  const cleanAlias = alias.toLowerCase().trim();
  if (!cleanAlias) return false;
  const escaped = cleanAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i');
  return regex.test(text);
}

interface BrandDictionaryEntry {
  canonical: string;
  aliases: string[];
}

const KNOWN_BRAND_DICTIONARY: BrandDictionaryEntry[] = [
  { canonical: 'Ultra Milk', aliases: ['ultra milk', 'ultramilk', 'susu ultra'] },
  { canonical: 'Optimum Nutrition Gold Standard', aliases: ['optimum nutrition', 'gold standard', 'on whey'] },
  { canonical: 'Evolene', aliases: ['evolene', 'isolene', 'evowhey'] },
  { canonical: 'Muscle First', aliases: ['muscle first', 'mfirst', 'pro whey', 'm1 whey'] },
  { canonical: 'Dymatize ISO100', aliases: ['dymatize', 'iso 100', 'iso100'] },
  { canonical: 'RimbaLife', aliases: ['rimbalife', 'rimba life'] },
  { canonical: 'Cimory High Protein', aliases: ['cimory high protein', 'cimory protein'] },
  { canonical: 'Cimory', aliases: ['cimory'] },
  { canonical: 'Frisian Flag', aliases: ['frisian flag', 'susu bendera'] },
  { canonical: 'Indomilk', aliases: ['indomilk'] },
  { canonical: 'Greenfields', aliases: ['greenfields', 'greenfield'] },
  { canonical: 'Diamond', aliases: ['diamond milk', 'susu diamond'] },
  { canonical: 'Bear Brand', aliases: ['bear brand', 'susu beruang'] },
  { canonical: 'L-Men', aliases: ['l-men', 'lmen', 'l men'] },
  { canonical: 'HiLo', aliases: ['hilo', 'hilo active', 'hilo protein'] },
  { canonical: 'V-Soy', aliases: ['v-soy', 'vsoy', 'homesoy'] },
  { canonical: 'Oatside', aliases: ['oatside'] },
  { canonical: 'Milo', aliases: ['milo'] },
  { canonical: 'Ovaltine', aliases: ['ovaltine'] },
  { canonical: 'Yakult', aliases: ['yakult'] },
  { canonical: 'Indomie', aliases: ['indomie'] },
  { canonical: 'Aqua', aliases: ['aqua', 'le minerale', 'cleo', 'nestle pure life'] },
];

interface VariantTokenRule {
  canonical: string;
  aliases: string[];
  onlyForBeverageOrPackaged?: boolean;
}

const VARIANT_TOKEN_RULES: VariantTokenRule[] = [
  { canonical: 'full_cream', aliases: ['full cream', 'fullcream', 'full-cream'] },
  { canonical: 'mocha', aliases: ['mocha', 'moka', 'mocca'] },
  { canonical: 'chocolate', aliases: ['chocolate', 'cokelat', 'coklat', 'choco'] },
  { canonical: 'strawberry', aliases: ['strawberry', 'stroberi'] },
  { canonical: 'low_fat', aliases: ['low fat', 'lowfat', 'low-fat', 'rendah lemak', 'high calcium'] },
  { canonical: 'vanilla', aliases: ['vanilla', 'vanila'] },
  { canonical: 'caramel', aliases: ['caramel', 'karamel'] },
  { canonical: 'taro', aliases: ['taro', 'talas'] },
  { canonical: 'matcha', aliases: ['matcha', 'green tea', 'greentea'] },
  { canonical: 'hazelnut', aliases: ['hazelnut'] },
  { canonical: 'cookies_cream', aliases: ['cookies and cream', 'cookies & cream', 'cookies cream'] },
  { canonical: 'skim', aliases: ['skim', 'non fat', 'nonfat', 'tanpa lemak'] },
  { canonical: 'less_sugar', aliases: ['less sugar', 'rendah gula', 'no sugar', 'tanpa gula', 'zero sugar', 'unsweetened'] },
  { canonical: 'high_protein', aliases: ['high protein', 'tinggi protein', 'ultra protein'] },
  { canonical: 'original_plain', aliases: ['original', 'plain', 'putih'], onlyForBeverageOrPackaged: true },
  { canonical: 'durian', aliases: ['durian'] },
  { canonical: 'melon', aliases: ['melon'] },
  { canonical: 'mango', aliases: ['mangga', 'mango'] },
  { canonical: 'lychee', aliases: ['lychee', 'leci'] },
  { canonical: 'kurma', aliases: ['kurma', 'dates'] },
  { canonical: 'cheese', aliases: ['cheese', 'keju'], onlyForBeverageOrPackaged: true },
  { canonical: 'pandan', aliases: ['pandan'] },
  { canonical: 'banana_flavor', aliases: ['pisang', 'banana'], onlyForBeverageOrPackaged: true },
];

export interface ExtractedQueryAttributes {
  normalizedQuery: string;
  semanticNormalizedQuery: string;
  barcode?: string;
  brand?: string;
  requestedVariants: string[];
  proteinCut?: string;
  skinState: 'with_skin' | 'skinless' | 'unspecified';
  boneState: 'bone_in' | 'boneless' | 'unspecified';
  eggPart: 'whole' | 'white_only' | 'yolk_only' | 'unspecified';
  negativeModifiers: string[];
  isBeverageOrPackagedContext: boolean;
  isPackagedProductQuery: boolean;
  isCompositeOrComplexDish: boolean;
  packSizeLabel?: string;
  detectedWeightGrams?: number;
  detectedVolumeMl?: number;
  detectedServingUnit?: 'gram' | 'ml' | 'scoop' | 'cup' | 'glass' | 'bottle' | 'portion';
  hasExplicitWeightInQuery: boolean;
}

const COMPLEX_DISH_MARKERS = [
  'nasi goreng',
  'nasi uduk',
  'nasi padang',
  'nasi kuning',
  'nasi campur',
  'nasi bakar',
  'gado-gado',
  'gado gado',
  'soto',
  'bakso',
  'mie ayam',
  'mie goreng',
  'mi goreng',
  'indomie',
  'rendang',
  'opor',
  'semur',
  'rawon',
  'capcay',
  'martabak',
  'bubur ayam',
  'pecel',
  'ketoprak',
  'seblak',
  'siomay',
  'batagor',
  'pempek',
  'sate',
  'lontong sayur',
  'sayur asem',
  'sayur lodeh',
  'pizza',
  'burger',
  'sandwich',
  'lasagna',
  'spaghetti',
  'carbonara',
  'ramen',
  'sushi',
  'salad',
  'smoothie',
  'sop buntut',
  'sop iga',
  'ayam geprek',
  'ayam penyet',
  'ayam rica',
  'ikan bakar sambal',
];

function normalizeSemanticFoodQuery(q: string): string {
  return q
    .replace(/\bberkulit\b/gi, 'dengan kulit')
    .replace(/\bskin[\s-]on\b/gi, 'with skin')
    .replace(/\btelur putih saja\b/gi, 'putih telur')
    .replace(/\bputih telur saja\b/gi, 'putih telur')
    .replace(/\bhanya putih telur\b/gi, 'putih telur')
    .replace(/\begg whites?\s+only\b/gi, 'egg white')
    .replace(/\bonly\s+egg\s+whites?\b/gi, 'egg white')
    .replace(/\bgoreng krispi\b/gi, 'goreng tepung')
    .replace(/\bcrispy fried\b/gi, 'breaded fried')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractQueryProductAttributes(
  query: string,
  brandOrLabel?: string,
  itemKindHint?: 'food' | 'beverage'
): ExtractedQueryAttributes {
  const raw = (query || '').trim();
  const q = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const semanticNormalizedQuery = normalizeSemanticFoodQuery(q);
  const combinedBrandText = `${q} ${(brandOrLabel || '').toLowerCase()}`.trim();

  // 1. Barcode (8-14 digits)
  const barcodeMatch = raw.match(/\b(\d{8,14})\b/);
  const barcode = barcodeMatch ? barcodeMatch[1] : undefined;

  // 2. Weight / Volume / Pack size extraction
  let detectedWeightGrams: number | undefined;
  let detectedVolumeMl: number | undefined;
  let detectedServingUnit: ExtractedQueryAttributes['detectedServingUnit'];
  let packSizeLabel: string | undefined;
  let hasExplicitWeightInQuery = false;

  const scoopMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:scoop|skup|sendok takar)\b/i);
  if (scoopMatch) {
    const scoops = parseFloat(scoopMatch[1]);
    if (!isNaN(scoops) && scoops > 0) {
      detectedWeightGrams = Math.round(scoops * 30);
      detectedVolumeMl = detectedWeightGrams;
      detectedServingUnit = 'scoop';
      packSizeLabel = `${scoops} scoop`;
      hasExplicitWeightInQuery = true;
    }
  }

  if (!detectedWeightGrams) {
    const literMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:liter|ltr|l)\b/i);
    if (literMatch && !q.includes('low')) {
      const liters = parseFloat(literMatch[1]);
      if (!isNaN(liters) && liters > 0 && liters <= 10) {
        detectedVolumeMl = Math.round(liters * 1000);
        detectedWeightGrams = detectedVolumeMl;
        detectedServingUnit = 'ml';
        packSizeLabel = `${liters} L (${detectedVolumeMl} ml)`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  if (!detectedWeightGrams) {
    const mlMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:ml|mili|mililiter|milliliter|milliliters)\b/i);
    if (mlMatch) {
      const ml = parseFloat(mlMatch[1]);
      if (!isNaN(ml) && ml > 0) {
        detectedVolumeMl = Math.round(ml);
        detectedWeightGrams = detectedVolumeMl;
        detectedServingUnit = 'ml';
        packSizeLabel = `${detectedVolumeMl} ml`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  if (!detectedWeightGrams) {
    const glassMatch = q.match(/(\d+)?\s*(?:gelas|cup|cangkir)\b/i);
    if (glassMatch) {
      const count = parseInt(glassMatch[1] || '1', 10);
      if (!isNaN(count) && count > 0) {
        detectedVolumeMl = count * 250;
        detectedWeightGrams = detectedVolumeMl;
        detectedServingUnit = 'glass';
        packSizeLabel = `${count} gelas`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  if (!detectedWeightGrams) {
    const bottleMatch = q.match(/(\d+)?\s*(?:botol|bottle)\b/i);
    if (bottleMatch) {
      const count = parseInt(bottleMatch[1] || '1', 10);
      if (!isNaN(count) && count > 0) {
        detectedVolumeMl = count * 500;
        detectedWeightGrams = detectedVolumeMl;
        detectedServingUnit = 'bottle';
        packSizeLabel = `${count} botol`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  if (!detectedWeightGrams) {
    const eggMatch =
      q.match(/(\d+)\s*(?:butir|biji|piece|pcs)?\s*(?:telur|telor|egg|eggs)\b/i) ||
      q.match(/(?:telur|telor|egg|eggs)\s*(\d+)\s*(?:butir|biji|piece|pcs)?\b/i);
    if (eggMatch) {
      const count = parseInt(eggMatch[1], 10);
      if (!isNaN(count) && count > 0 && count <= 20) {
        detectedWeightGrams = count * 50;
        detectedServingUnit = 'portion';
        packSizeLabel = `${count} butir (${detectedWeightGrams}g)`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  if (!detectedWeightGrams) {
    const gramMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:gram|grams|gr|g)\b/i);
    if (gramMatch) {
      const g = parseFloat(gramMatch[1]);
      if (!isNaN(g) && g > 0) {
        detectedWeightGrams = Math.round(g);
        detectedServingUnit = 'gram';
        packSizeLabel = `${detectedWeightGrams} g`;
        hasExplicitWeightInQuery = true;
      }
    }
  }

  // 3. Negative modifiers ("tanpa kecap", "tanpa minyak", "without skin", "no sugar")
  const negativeModifiers: string[] = [];
  const negRegex = /\b(?:tanpa|without|no|minus|bebas)\s+([a-z]+(?:\s+[a-z]+)?)/gi;
  let negMatch: RegExpExecArray | null;
  while ((negMatch = negRegex.exec(q)) !== null) {
    const phrase = negMatch[1].trim();
    if (phrase && !negativeModifiers.includes(phrase)) {
      negativeModifiers.push(phrase);
    }
  }

  // 4. Critical nutrition-altering physical attributes (skin, bone, cut, egg part)
  let skinState: ExtractedQueryAttributes['skinState'] = 'unspecified';
  if (/\b(tanpa kulit|bebas kulit|buang kulit|kulit dibuang|skinless|without skin|no skin)\b/i.test(q)) {
    skinState = 'skinless';
  } else if (/\b(dengan kulit|berkulit|pakai kulit|memakai kulit|ada kulit|kulitnya|kulit ayam|with skin|skin[\s-]on)\b/i.test(q)) {
    skinState = 'with_skin';
  }

  let boneState: ExtractedQueryAttributes['boneState'] = 'unspecified';
  if (/\b(tanpa tulang|bebas tulang|boneless|without bone|no bone)\b/i.test(q)) {
    boneState = 'boneless';
  } else if (/\b(dengan tulang|bertulang|pakai tulang|ada tulang|bone[\s-]in|with bone)\b/i.test(q)) {
    boneState = 'bone_in';
  }

  let proteinCut: string | undefined;
  if (/\b(paha ayam|paha atas|paha bawah|drumstick|pentung|chicken thigh|chicken leg)\b/i.test(q)) {
    proteinCut = 'chicken_thigh';
  } else if (/\b(dada ayam|ayam dada|chicken breast|breast fillet)\b/i.test(q)) {
    proteinCut = 'chicken_breast';
  } else if (/\b(sayap ayam|chicken wing|chicken wings|wings)\b/i.test(q)) {
    proteinCut = 'chicken_wing';
  } else if (/\b(ceker ayam|ceker|chicken feet)\b/i.test(q)) {
    proteinCut = 'chicken_feet';
  } else if (/\b(ati ampela|hati ayam|ampela|usus ayam|chicken liver|gizzard)\b/i.test(q)) {
    proteinCut = 'chicken_organ';
  } else if (/\b(kulit ayam|chicken skin|keripik kulit)\b/i.test(q)) {
    proteinCut = 'chicken_skin';
  } else if (/\b(daging sapi berlemak|daging cincang|daging giling|ground beef|minced beef|fatty beef)\b/i.test(q)) {
    proteinCut = 'beef_fatty';
  } else if (/\b(daging sapi|sirloin|tenderloin|gandik|lean beef|top round)\b/i.test(q)) {
    proteinCut = 'beef_lean';
  }

  let eggPart: ExtractedQueryAttributes['eggPart'] = 'unspecified';
  if (/\b(putih telur|telur putih|hanya putih|egg white|egg whites|white only)\b/i.test(q)) {
    eggPart = 'white_only';
  } else if (/\b(kuning telur|telur kuning|hanya kuning|egg yolk|egg yolks|yolk only)\b/i.test(q)) {
    eggPart = 'yolk_only';
  } else if (/\b(dengan kuning telur|telur utuh|whole egg|with yolk)\b/i.test(q)) {
    eggPart = 'whole';
  }

  // 5. Brand extraction
  let brand: string | undefined;
  for (const entry of KNOWN_BRAND_DICTIONARY) {
    if (entry.aliases.some((alias) => matchesFoodAlias(combinedBrandText, alias))) {
      brand = entry.canonical;
      break;
    }
  }

  // 6. Context detection (beverage / packaged)
  const isBeverageOrPackagedContext = Boolean(
    itemKindHint === 'beverage' ||
      brand ||
      barcode ||
      /\b(susu|milk|uht|whey|yogurt|yoghurt|minuman|kotak|botol|kaleng|kemasan|sachet|biskuit|biscuit|wafer|snack|kue|roti kemasan|protein bar|cereal|sereal)\b/i.test(q)
  );

  // Exclude false-positive "putih" when referring to non-milk staples (nasi putih, putih telur, tahu putih, air putih)
  const isNonMilkWhiteFood =
    /\b(nasi putih|beras putih|putih telur|telur putih|tahu putih|air putih|roti putih|white rice|egg white|white tofu|white bread|plain water)\b/i.test(q);
  const isDirectBananaFood = /\b(pisang|banana)\b/i.test(q) && !isBeverageOrPackagedContext;

  // 7. Variant / Flavor extraction
  const requestedVariants: string[] = [];
  for (const rule of VARIANT_TOKEN_RULES) {
    if (rule.onlyForBeverageOrPackaged && !isBeverageOrPackagedContext) continue;
    if (rule.canonical === 'original_plain' && isNonMilkWhiteFood) continue;
    if (rule.canonical === 'banana_flavor' && isDirectBananaFood) continue;
    if (rule.aliases.some((alias) => matchesFoodAlias(q, alias))) {
      requestedVariants.push(rule.canonical);
    }
  }

  // Generic "rasa X" extraction if X wasn't in known flavor tokens
  const explicitRasaMatch = q.match(/\brasa\s+([a-z0-9]+(?:\s+[a-z0-9]+)?)/i);
  if (explicitRasaMatch) {
    const rawFlavorPhrase = explicitRasaMatch[1]
      .replace(/\b(200|250|125|1000|ml|gram|gr|g|kotak|botol)\b/gi, '')
      .trim();
    if (rawFlavorPhrase && requestedVariants.length === 0) {
      requestedVariants.push(`custom_${rawFlavorPhrase.replace(/\s+/g, '_')}`);
    }
  }

  const isPackagedProductQuery = Boolean(
    brand ||
      barcode ||
      requestedVariants.length > 0 ||
      /\b(uht|kemasan|sachet|kotak|kaleng|protein bar|mass gainer|weight gainer|yogurt|yoghurt|ultra milk|ultramilk|frisian flag|indomilk|cimory|greenfields|bear brand|yakult|oatside)\b/i.test(q)
  );

  // 8. Composite / Accompaniment / Complex recipe detection
  // Strip ONLY known minor cooking extras, physical identity modifiers (skin/bone/yolk), and explicit negative modifiers
  const strippedForComplexity = q
    .replace(/\b(dengan|pakai|menggunakan|memakai|ditambah|plus|tanpa|without|no|with|using)\s+(sedikit\s+)?(minyak(\s+goreng|\s+zaitun)?|mentega|margarin|tepung(\s+bumbu)?|saus\s+tiram|saos\s+tiram|kecap(\s+manis)?|gula(\s+pasir|\s+aren)?|sambal|garam|lada|oil|butter|flour|oyster\s+sauce|sweet\s+soy\s+sauce|soy\s+sauce|sugar|kulit|tulang|kuning\s+telur|skin|bone|yolk)\b/gi, ' ')
    .replace(/\b(dan|and)\s+(saus\s+tiram|saos\s+tiram|kecap(\s+manis)?|minyak(\s+goreng|\s+zaitun)?|mentega|gula|tepung|sambal|oyster\s+sauce|soy\s+sauce)\b/gi, ' ')
    .replace(/\b(?:tanpa|without|no|minus|bebas)\s+[a-z]+(?:\s+[a-z]+)?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const hasComplexMarker = COMPLEX_DISH_MARKERS.some((marker) => matchesFoodAlias(q, marker));
  const hasMultiDishJoiner =
    /\+|,|\b(dan|and|plus|sama|campur|berisi|isi|dengan|with|topping|toping|pakai)\b/i.test(strippedForComplexity) &&
    !isPackagedProductQuery;

  const isCompositeOrComplexDish = Boolean(hasComplexMarker || hasMultiDishJoiner);

  return {
    normalizedQuery: q,
    semanticNormalizedQuery,
    barcode,
    brand,
    requestedVariants,
    proteinCut,
    skinState,
    boneState,
    eggPart,
    negativeModifiers,
    isBeverageOrPackagedContext,
    isPackagedProductQuery,
    isCompositeOrComplexDish,
    packSizeLabel,
    detectedWeightGrams,
    detectedVolumeMl,
    detectedServingUnit,
    hasExplicitWeightInQuery,
  };
}

interface ScoredDatabaseCandidate {
  key: string;
  item: FoodCompositionItem;
  matchedAlias: string;
  score: number;
  matchTier: 1 | 2;
  searchStage: 'exact_match' | 'semantic_search';
  variantConflict: boolean;
  brandConflict: boolean;
}

interface AttributeConflictRecord {
  key: string;
  name: string;
  reason: string;
}

function getItemVariantCanonicals(item: FoodCompositionItem): string[] {
  const variantCorpus = `${item.variant || ''} ${(item.variantAliases || []).join(' ')}`.toLowerCase();
  const matched: string[] = [];
  for (const rule of VARIANT_TOKEN_RULES) {
    if (rule.aliases.some((alias) => matchesFoodAlias(variantCorpus, alias))) {
      matched.push(rule.canonical);
    }
  }
  return matched;
}

function evaluateDatabaseCandidates(
  attrs: ExtractedQueryAttributes,
  lang: 'id' | 'en' = 'id'
): {
  bestCandidate?: ScoredDatabaseCandidate;
  brandFamilyCandidates: ScoredDatabaseCandidate[];
  attributeConflicts: AttributeConflictRecord[];
  hadVariantConflict: boolean;
  hadBrandMatch: boolean;
} {
  const isEn = lang === 'en';
  const q = attrs.normalizedQuery;
  const sq = attrs.semanticNormalizedQuery;
  const scored: ScoredDatabaseCandidate[] = [];
  const brandFamilyCandidates: ScoredDatabaseCandidate[] = [];
  const attributeConflicts: AttributeConflictRecord[] = [];
  let hadVariantConflict = false;
  let hadBrandMatch = false;

  for (const [key, item] of Object.entries(FOOD_COMPOSITION_DATABASE)) {
    // Camera-prepared dishes (tahu_goreng, telur_dadar, telur_mata_sapi, acar_timun) are scoped
    // for Camera AI component matching & autocomplete; text Meal Tracker applies cooking modifiers onto base items.
    if (item.cameraPreparedEntry) {
      continue;
    }

    // Disallow mass gainer matching whey_protein
    if (key === 'whey_protein' && /\b(mass gainer|weight gainer|serious mass|gainer)\b/i.test(q)) {
      continue;
    }

    // 1. Barcode exact match
    if (attrs.barcode && item.barcodes?.includes(attrs.barcode)) {
      scored.push({
        key,
        item,
        matchedAlias: attrs.barcode,
        score: 100,
        matchTier: 1,
        searchStage: 'exact_match',
        variantConflict: false,
        brandConflict: false,
      });
      continue;
    }

    // 2. Hard Cut / Part Separation (Stage 1 & 2 safety rule)
    // Never treat chicken thigh/wing/feet/organ/skin as skinless chicken breast or vice versa!
    if (attrs.proteinCut) {
      if (item.proteinCut && item.proteinCut !== attrs.proteinCut) {
        continue;
      }
      if (!item.proteinCut && (key === 'dada_ayam' || key === 'paha_ayam')) {
        continue;
      }
    }

    // 3. Hard Egg Part Separation
    if (attrs.eggPart !== 'unspecified' && item.eggPart) {
      if (attrs.eggPart === 'white_only' && item.eggPart !== 'white_only') {
        continue;
      }
      if (attrs.eggPart === 'yolk_only' && item.eggPart !== 'yolk_only') {
        attributeConflicts.push({
          key,
          name: isEn ? item.nameEn : item.nameId,
          reason: isEn
            ? `Database only stores "${item.nameEn}", whereas you requested egg yolk only`
            : `Database hanya memiliki "${item.nameId}", bukan khusus kuning telur saja`,
        });
        continue;
      }
      if (attrs.eggPart === 'whole' && item.eggPart === 'white_only') {
        continue;
      }
    }

    // 4. Brand verification
    let brandMatched = false;
    let brandConflict = false;
    if (attrs.brand) {
      if (item.brand) {
        const sameBrand =
          item.brand.toLowerCase() === attrs.brand.toLowerCase() ||
          (item.brandAliases || []).some((ba) => matchesFoodAlias(q, ba));
        if (sameBrand) {
          brandMatched = true;
          hadBrandMatch = true;
        } else {
          brandConflict = true;
          continue; // Hard reject wrong brand
        }
      } else {
        const genericMentionsBrand = [...item.aliasesId, ...item.aliasesEn].some((a) =>
          matchesFoodAlias(q, a) && KNOWN_BRAND_DICTIONARY.some((b) => b.canonical === attrs.brand && b.aliases.some((ba) => a.toLowerCase().includes(ba)))
        );
        if (!genericMentionsBrand) {
          continue; // Do NOT silently match generic items when a commercial brand was asked
        }
        brandMatched = true;
        hadBrandMatch = true;
      }
    }

    // 5. Match against primary (Stage 1) and semantic normalized (Stage 2) aliases
    const allAliases = [
      item.nameId.toLowerCase(),
      item.nameEn.toLowerCase(),
      ...item.aliasesId.map((a) => a.toLowerCase()),
      ...item.aliasesEn.map((a) => a.toLowerCase()),
    ];

    // Standalone bare queries ('ayam', 'nasi', 'telur') still map to their base item for explicit clarification prompts,
    // without allowing generic single-word aliases to hijack composite foods like 'Mie Telur' or 'Bihun Goreng'.
    if (
      (key === 'dada_ayam' && (q === 'ayam' || q === 'chicken')) ||
      (key === 'nasi_putih' && (q === 'nasi' || q === 'rice')) ||
      (key === 'telur_ayam' && (q === 'telur' || q === 'egg' || q === 'eggs'))
    ) {
      allAliases.push(q);
    }

    let exactAlias = '';
    let semanticAlias = '';
    for (const alias of allAliases) {
      if (matchesFoodAlias(q, alias) && alias.length > exactAlias.length) {
        exactAlias = alias;
      }
      if (sq !== q && matchesFoodAlias(sq, alias) && alias.length > semanticAlias.length) {
        semanticAlias = alias;
      }
    }
    const longestMatchedAlias = exactAlias || semanticAlias;

    // 6. Hard Skin & Bone Attribute Separation (Never map "dengan kulit" -> "tanpa kulit"!)
    if (longestMatchedAlias) {
      if (attrs.skinState === 'with_skin' && item.skinState === 'skinless') {
        attributeConflicts.push({
          key,
          name: isEn ? item.nameEn : item.nameId,
          reason: isEn
            ? `Database only has "${item.nameEn}" (skinless), whereas your input specifies with skin`
            : `Database utama hanya memiliki "${item.nameId}" (tanpa kulit), sedangkan Anda memasukkan dengan kulit`,
        });
        continue;
      }
      if (attrs.skinState === 'skinless' && item.skinState === 'with_skin') {
        attributeConflicts.push({
          key,
          name: isEn ? item.nameEn : item.nameId,
          reason: isEn
            ? `Database item "${item.nameEn}" includes skin, whereas you specified skinless`
            : `Database "${item.nameId}" berkulit, sedangkan Anda meminta tanpa kulit`,
        });
        continue;
      }
      if (attrs.boneState === 'bone_in' && item.boneState === 'boneless') {
        attributeConflicts.push({
          key,
          name: isEn ? item.nameEn : item.nameId,
          reason: isEn
            ? `Database item "${item.nameEn}" is boneless, whereas you specified bone-in`
            : `Database "${item.nameId}" tanpa tulang, sedangkan Anda memasukkan dengan tulang`,
        });
        continue;
      }
    }

    // 7. Brand + variant check
    const itemVariantCanonicals = getItemVariantCanonicals(item);
    let variantMatched = false;
    let variantConflict = false;

    if (attrs.requestedVariants.length > 0) {
      const requestedNonCustom = attrs.requestedVariants;
      const matchesRequestedVariant = requestedNonCustom.every((rv) =>
        itemVariantCanonicals.includes(rv)
      );
      if (matchesRequestedVariant && itemVariantCanonicals.length > 0) {
        variantMatched = true;
      } else if (
        item.isPackagedProduct ||
        item.variant ||
        item.productType === 'uht_milk' ||
        item.productType === 'fresh_milk' ||
        item.productType === 'soy_milk' ||
        item.productType === 'high_protein_milk'
      ) {
        variantConflict = true;
        hadVariantConflict = true;
      }
    }

    if (brandMatched && item.brand) {
      brandFamilyCandidates.push({
        key,
        item,
        matchedAlias: longestMatchedAlias || item.nameId,
        score: variantMatched ? 95 : 70,
        matchTier: variantMatched ? 1 : 2,
        searchStage: exactAlias ? 'exact_match' : 'semantic_search',
        variantConflict,
        brandConflict,
      });
    }

    if (variantConflict) {
      continue;
    }

    if (!longestMatchedAlias && !(brandMatched && variantMatched)) {
      continue;
    }

    // Structured confidence scoring (0 - 100)
    let score = 0;
    if (brandMatched) score += 30;
    if (variantMatched) score += 35;
    if (longestMatchedAlias) {
      score += longestMatchedAlias === q ? 40 : 30;
      if (longestMatchedAlias.length >= 12) score += 5;
    }
    if (item.skinState && attrs.skinState === item.skinState) {
      score += 10;
    }
    if (item.eggPart && attrs.eggPart === item.eggPart) {
      score += 15;
    }
    if (item.packSizesMlOrG && attrs.detectedVolumeMl && item.packSizesMlOrG.includes(attrs.detectedVolumeMl)) {
      score += 5;
    }
    if (!attrs.brand && !item.isPackagedProduct) {
      score += 10;
    }

    const clampedScore = Math.min(100, score);
    const tier: 1 | 2 = (brandMatched && variantMatched) || clampedScore >= 85 ? 1 : 2;
    const isExactStage =
      Boolean(exactAlias) &&
      (exactAlias === q || tier === 1);

    scored.push({
      key,
      item,
      matchedAlias: longestMatchedAlias || `${item.brand} ${item.variant}`,
      score: clampedScore,
      matchTier: tier,
      searchStage: isExactStage ? 'exact_match' : 'semantic_search',
      variantConflict: false,
      brandConflict: false,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.matchedAlias.length - a.matchedAlias.length;
  });

  return {
    bestCandidate: scored[0],
    brandFamilyCandidates,
    attributeConflicts,
    hadVariantConflict,
    hadBrandMatch,
  };
}

export function findMatchingFoodItem(
  text: string
): { key: string; item: FoodCompositionItem; matchedAlias: string } | undefined {
  const attrs = extractQueryProductAttributes(text);
  if (attrs.isCompositeOrComplexDish) {
    return undefined;
  }
  const { bestCandidate } = evaluateDatabaseCandidates(attrs);
  if (!bestCandidate || bestCandidate.variantConflict || bestCandidate.brandConflict) {
    return undefined;
  }
  return {
    key: bestCandidate.key,
    item: bestCandidate.item,
    matchedAlias: bestCandidate.matchedAlias,
  };
}

/**
 * Live Database Search for instant autocomplete dropdown in MealTrackerModal
 */
export function searchFoodDatabaseSuggestions(
  query: string,
  itemKind?: 'food' | 'beverage',
  lang: 'id' | 'en' = 'id',
  limit = 6
): ProductCandidateOption[] {
  const q = (query || '').toLowerCase().trim();
  if (q.length < 2) return [];

  const isEn = lang === 'en';
  const attrs = extractQueryProductAttributes(query, undefined, itemKind);
  const results: Array<{ option: ProductCandidateOption; score: number }> = [];

  for (const [key, item] of Object.entries(FOOD_COMPOSITION_DATABASE)) {
    if (itemKind === 'beverage' && !item.isBeverage && item.category !== 'beverage' && item.category !== 'hydration') {
      continue;
    }
    if (itemKind === 'food' && (item.isBeverage || item.category === 'hydration')) {
      continue;
    }

    // Strict brand filter if user typed a known brand
    if (attrs.brand && item.brand && item.brand.toLowerCase() !== attrs.brand.toLowerCase()) {
      continue;
    }

    // Strict variant exclusion if user typed a conflicting variant
    const itemVariants = getItemVariantCanonicals(item);
    if (attrs.requestedVariants.length > 0 && itemVariantCanonicalsMismatch(attrs.requestedVariants, itemVariants)) {
      continue;
    }

    const searchCorpus = [
      item.nameId,
      item.nameEn,
      item.brand || '',
      item.variant || '',
      ...(item.variantAliases || []),
      ...item.aliasesId,
      ...item.aliasesEn,
    ]
      .join(' ')
      .toLowerCase();

    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const matchedTokens = tokens.filter((t) => searchCorpus.includes(t));
    if (matchedTokens.length === 0) continue;

    let score = Math.round((matchedTokens.length / tokens.length) * 70);
    if (searchCorpus.includes(q)) score += 25;
    if (attrs.brand && item.brand?.toLowerCase() === attrs.brand.toLowerCase()) score += 15;
    if (attrs.requestedVariants.some((rv) => itemVariants.includes(rv))) score += 20;

    const ref = item.isBeverage ? item.raw : item.cooked;
    const sourceLabel =
      item.source === 'BrandLabel'
        ? isEn
          ? 'Official Label'
          : 'Label Resmi'
        : item.source;

    results.push({
      score: Math.min(100, score),
      option: {
        foodKey: key,
        displayName: isEn ? item.nameEn : item.nameId,
        brand: item.brand,
        variant: item.variant,
        packSizeLabel: item.defaultVolumeMl ? `${item.defaultVolumeMl} ml` : `${item.defaultServingGrams} g`,
        caloriesPer100: ref.caloriesKcal,
        proteinPer100: ref.proteinG,
        carbsPer100: ref.carbsG,
        fatPer100: ref.fatG,
        unitLabel: item.isBeverage ? '100ml' : '100g',
        confidenceScore: Math.min(100, score),
        sourceLabel,
      },
    });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.option);
}

function itemVariantCanonicalsMismatch(requestedVariants: string[], itemVariants: string[]): boolean {
  if (requestedVariants.length === 0) return false;
  if (itemVariants.length === 0) return false;
  return !requestedVariants.some((rv) => itemVariants.includes(rv));
}

// -------------------------------------------------------------
// SPECIFIC-IDENTITY CACHE (IN-MEMORY + LOCALSTORAGE)
// Never shares cache keys across different brands or variants!
// -------------------------------------------------------------
const NUTRITION_CACHE_STORAGE_KEY = 'startset_nutrition_analysis_cache_v1';
const MEMORY_ANALYSIS_CACHE = new Map<string, FoodIdentificationResult>();
const MAX_CACHE_ENTRIES = 120;

export function buildFoodAnalysisCacheKey(params: {
  query: string;
  brandOrLabel?: string;
  itemKind?: 'food' | 'beverage';
  language?: 'id' | 'en';
}): string {
  const { query, brandOrLabel = '', itemKind = 'food', language = 'id' } = params;
  const attrs = extractQueryProductAttributes(query, brandOrLabel, itemKind);

  // Strip ONLY standalone weight quantities from query identity so "100g" vs "150g" can reuse base nutrition & scale mathematically
  const identityQuery = attrs.normalizedQuery
    .replace(/\b\d+(?:\.\d+)?\s*(?:gram|grams|gr|g|ml|mili|mililiter|milliliter|milliliters|liter|ltr|scoop|skup|gelas|cup|botol|bottle)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const brandKey = (attrs.brand || brandOrLabel || 'generic').toLowerCase().trim();
  const variantKey = attrs.requestedVariants.length > 0 ? attrs.requestedVariants.slice().sort().join('+') : 'default';
  const barcodeKey = attrs.barcode || 'no_barcode';
  const cutKey = attrs.proteinCut || 'any_cut';
  const skinKey = attrs.skinState;
  const boneKey = attrs.boneState;
  const eggKey = attrs.eggPart;
  const negKey = attrs.negativeModifiers.length > 0 ? attrs.negativeModifiers.slice().sort().join('+') : 'no_neg';

  return `${language}|${itemKind}|${brandKey}|${variantKey}|${barcodeKey}|${cutKey}|${skinKey}|${boneKey}|${eggKey}|${negKey}|${identityQuery}`;
}

export function getCachedFoodAnalysis(
  params: {
    query: string;
    brandOrLabel?: string;
    itemKind?: 'food' | 'beverage';
    language?: 'id' | 'en';
  }
): FoodIdentificationResult | null {
  const cacheKey = buildFoodAnalysisCacheKey(params);
  let cached = MEMORY_ANALYSIS_CACHE.get(cacheKey);

  if (!cached && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(NUTRITION_CACHE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, FoodIdentificationResult>;
        if (parsed && parsed[cacheKey]) {
          cached = parsed[cacheKey];
          MEMORY_ANALYSIS_CACHE.set(cacheKey, cached);
        }
      }
    } catch (_) {}
  }

  if (!cached) return null;

  // Re-apply current query's explicit weight/volume so changing "200ml" -> "250ml" uses cached per-100ml nutrition proportionally
  const attrs = extractQueryProductAttributes(params.query, params.brandOrLabel, params.itemKind);
  return {
    ...cached,
    detectedWeightGrams: attrs.hasExplicitWeightInQuery ? attrs.detectedWeightGrams : cached.detectedWeightGrams,
    detectedVolumeMl: attrs.hasExplicitWeightInQuery ? attrs.detectedVolumeMl : cached.detectedVolumeMl,
    detectedServingUnit: attrs.hasExplicitWeightInQuery ? attrs.detectedServingUnit : cached.detectedServingUnit,
    detectedPackSizeLabel: attrs.packSizeLabel || cached.detectedPackSizeLabel,
    hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
    cacheHit: true,
  };
}

export function setCachedFoodAnalysis(
  params: {
    query: string;
    brandOrLabel?: string;
    itemKind?: 'food' | 'beverage';
    language?: 'id' | 'en';
  },
  result: FoodIdentificationResult
): void {
  // Never cache ambiguous prompts or not-found errors
  if (result.isAmbiguous || result.specificProductNotFound) return;

  const cacheKey = buildFoodAnalysisCacheKey(params);
  if (MEMORY_ANALYSIS_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = MEMORY_ANALYSIS_CACHE.keys().next().value;
    if (oldestKey) MEMORY_ANALYSIS_CACHE.delete(oldestKey);
  }
  MEMORY_ANALYSIS_CACHE.set(cacheKey, { ...result, cacheHit: false });

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(NUTRITION_CACHE_STORAGE_KEY);
      const parsed: Record<string, FoodIdentificationResult> = raw ? JSON.parse(raw) : {};
      parsed[cacheKey] = { ...result, cacheHit: false };
      const keys = Object.keys(parsed);
      if (keys.length > MAX_CACHE_ENTRIES) {
        for (let i = 0; i < keys.length - MAX_CACHE_ENTRIES; i++) {
          delete parsed[keys[i]];
        }
      }
      localStorage.setItem(NUTRITION_CACHE_STORAGE_KEY, JSON.stringify(parsed));
    } catch (_) {}
  }
}

export function clearNutritionAnalysisCache(): void {
  MEMORY_ANALYSIS_CACHE.clear();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(NUTRITION_CACHE_STORAGE_KEY);
    } catch (_) {}
  }
}

/**
 * 5. IDENTIFIKASI MAKANAN DENGAN MEKANISME DATABASE FIRST & MATCHING CONFIDENCE
 * Mengutamakan pencocokan database terverifikasi (merek, nama produk, varian/rasa, kemasan)
 * sebelum memutuskan apakah diperlukan AI fallback atau klarifikasi varian.
 */
export function identifyFoodWithLocalFallback(
  query: string,
  lang: 'id' | 'en' = 'id',
  options?: {
    brandOrLabel?: string;
    itemKindHint?: 'food' | 'beverage';
    skipCache?: boolean;
  }
): FoodIdentificationResult {
  const isEn = lang === 'en';
  const rawQuery = (query || '').trim();
  const q = rawQuery.toLowerCase();

  if (!options?.skipCache && rawQuery) {
    const cached = getCachedFoodAnalysis({
      query: rawQuery,
      brandOrLabel: options?.brandOrLabel,
      itemKind: options?.itemKindHint,
      language: lang,
    });
    if (cached) {
      return cached;
    }
  }

  const attrs = extractQueryProductAttributes(rawQuery, options?.brandOrLabel, options?.itemKindHint);
  let detectedWeightGrams = attrs.detectedWeightGrams;
  let detectedVolumeMl = attrs.detectedVolumeMl;
  let detectedServingUnit = attrs.detectedServingUnit;
  const detectedBrand = attrs.brand || (options?.brandOrLabel?.trim() || undefined);

  // 2. Deteksi Metode Memasak
  let detectedMethod: CookingMethod = 'kukus'; // Default netral
  if (
    q.includes('goreng tepung') ||
    q.includes('krispi') ||
    q.includes('crispy') ||
    q.includes('breaded') ||
    q.includes('battered') ||
    (q.includes('goreng') && q.includes('tepung'))
  ) {
    detectedMethod = 'goreng_tepung';
  } else if (
    q.includes('goreng mentega') ||
    q.includes('butter fried') ||
    q.includes('sauteed in butter') ||
    (q.includes('goreng') && q.includes('mentega'))
  ) {
    detectedMethod = 'goreng_mentega';
  } else if (
    q.includes('tumis') ||
    q.includes('cah ') ||
    q.includes('stir-fry') ||
    q.includes('stir fried') ||
    q.includes('stir-fried') ||
    q.includes('orek')
  ) {
    detectedMethod = 'tumis';
  } else if (
    q.includes('goreng') ||
    q.includes('fried') ||
    q.includes('deep-fry') ||
    q.includes('deep fry') ||
    q.includes('ceplok') ||
    q.includes('dadar') ||
    q.includes('omelet')
  ) {
    detectedMethod = 'goreng';
  } else if (q.includes('bakar') || q.includes('char-grilled') || q.includes('chargrilled')) {
    detectedMethod = 'bakar';
  } else if (
    q.includes('panggang') ||
    q.includes('oven') ||
    q.includes('air-fry') ||
    q.includes('air fryer') ||
    q.includes('baked') ||
    q.includes('roast') ||
    q.includes('grilled')
  ) {
    detectedMethod = 'panggang';
  } else if (q.includes('rebus') || q.includes('boiled') || q.includes('poached') || q.includes('kuah') || q.includes('sup')) {
    detectedMethod = 'rebus';
  } else if (q.includes('kukus') || q.includes('steamed') || q.includes('steam')) {
    detectedMethod = 'kukus';
  } else if (q.includes('mentah') || q.includes('raw') || q.includes('fresh') || q.includes('segar')) {
    detectedMethod = 'mentah';
  }

  // 3. Deteksi Status Berat Mentah vs Matang
  let detectedState: WeightState = 'cooked';
  if (q.includes('mentah') || q.includes('raw') || q.includes('uncooked') || detectedMethod === 'mentah') {
    detectedState = 'raw';
  } else if (q.includes('matang') || q.includes('cooked') || q.includes('masak')) {
    detectedState = 'cooked';
  } else {
    if (q.includes('beras') || q.includes('oat') || q.includes('whey')) {
      detectedState = 'raw';
    } else {
      detectedState = 'cooked';
    }
  }

  // 4. Deteksi Bahan Tambahan (Extras) Independen dari Teks Pengguna (Menghormati Negative Modifiers seperti "tanpa kecap")
  const detectedExtras: FoodExtraIngredient[] = [];
  const excludesOil = attrs.negativeModifiers.some((m) => m.includes('minyak') || m.includes('oil'));
  const excludesButter = attrs.negativeModifiers.some((m) => m.includes('mentega') || m.includes('margarin') || m.includes('butter'));
  const excludesFlour = attrs.negativeModifiers.some((m) => m.includes('tepung') || m.includes('flour'));
  const excludesOyster = attrs.negativeModifiers.some((m) => m.includes('tiram') || m.includes('oyster'));
  const excludesKecap = attrs.negativeModifiers.some((m) => m.includes('kecap') || m.includes('soy'));
  const excludesSugar = attrs.negativeModifiers.some((m) => m.includes('gula') || m.includes('sugar'));

  if (!excludesOil && (q.includes('minyak') || q.includes('oil'))) {
    if (!q.includes('tanpa minyak') && !q.includes('no oil')) {
      let oilGrams = 10;
      if (
        q.includes('1 sendok teh') ||
        q.includes('1 sdt') ||
        q.includes('1 tsp') ||
        q.includes('sdt') ||
        q.includes('sedikit minyak') ||
        q.includes('sedikit oil') ||
        q.includes('light oil')
      ) {
        oilGrams = 5;
      } else {
        const sdmMatch = q.match(/(\d+)\s*(?:sdm|sendok makan|tbsp)/i);
        if (sdmMatch) {
          oilGrams = Math.max(5, parseInt(sdmMatch[1], 10) * 10);
        }
      }
      const factor = oilGrams / 100;
      detectedExtras.push({
        id: 'minyak_goreng',
        extraId: 'minyak_goreng',
        name: isEn ? `Cooking Oil (${oilGrams}g)` : `Minyak Goreng (${oilGrams}g)`,
        nameEn: `Cooking Oil (${oilGrams}g)`,
        type: 'oil',
        amountGrams: oilGrams,
        caloriesKcal: Math.round(884 * factor),
        proteinG: 0,
        carbsG: 0,
        fatG: oilGrams,
        fiberG: 0,
      });
    }
  } else if (!excludesOil && (q.includes('telur dadar') || q.includes('omelet')) && !q.includes('tanpa minyak')) {
    // Telur dadar menyerap lebih banyak minyak wajan (~10g/1 sdm) dibanding ceplok/goreng standar (8g)
    detectedExtras.push({
      id: 'minyak_goreng',
      extraId: 'minyak_goreng',
      name: isEn ? 'Cooking Oil (10g pan oil)' : 'Minyak Goreng (10g tumis dadar)',
      nameEn: 'Cooking Oil (10g)',
      type: 'oil',
      amountGrams: 10,
      caloriesKcal: 88,
      proteinG: 0,
      carbsG: 0,
      fatG: 10,
      fiberG: 0,
    });
  }

  if (!excludesButter && (q.includes('mentega') || q.includes('margarin') || q.includes('butter'))) {
    detectedExtras.push({
      id: 'mentega_margarin',
      extraId: 'mentega_margarin',
      name: isEn ? 'Butter / Margarine (1 tbsp / 10g)' : 'Mentega / Margarin (1 sdm / 10g)',
      nameEn: 'Butter / Margarine (10g)',
      type: 'butter',
      amountGrams: 10,
      caloriesKcal: 72,
      proteinG: 0.1,
      carbsG: 0,
      fatG: 8.1,
      fiberG: 0,
    });
  }

  if (!excludesFlour && (q.includes('tepung') || q.includes('flour') || q.includes('batter')) && detectedMethod !== 'goreng_tepung') {
    detectedExtras.push({
      id: 'tepung_bumbu',
      extraId: 'tepung_bumbu',
      name: isEn ? 'Batter Flour (15g)' : 'Tepung Bumbu / Balur (15g)',
      nameEn: 'Batter Flour (15g)',
      type: 'flour',
      amountGrams: 15,
      caloriesKcal: 55,
      proteinG: 1.5,
      carbsG: 11.4,
      fatG: 0.15,
      fiberG: 0.4,
    });
  }

  if (!excludesOyster && (q.includes('saus tiram') || q.includes('saos tiram') || q.includes('oyster sauce'))) {
    detectedExtras.push({
      id: 'saus_tiram',
      extraId: 'saus_tiram',
      name: isEn ? 'Oyster Sauce (1 tbsp / 15g)' : 'Saus Tiram (1 sdm / 15g)',
      nameEn: 'Oyster Sauce (15g)',
      type: 'sauce',
      amountGrams: 15,
      caloriesKcal: 8,
      proteinG: 0.2,
      carbsG: 1.7,
      fatG: 0.03,
      fiberG: 0,
    });
  }

  if (
    !excludesKecap &&
    (q.includes('kecap manis') ||
      (q.includes('kecap') && !q.includes('saus tiram')) ||
      q.includes('sweet soy') ||
      q.includes('soy sauce'))
  ) {
    detectedExtras.push({
      id: 'kecap_manis',
      extraId: 'kecap_manis',
      name: isEn ? 'Sweet Soy Sauce (1 tbsp / 15g)' : 'Kecap Manis (1 sdm / 15g)',
      nameEn: 'Sweet Soy Sauce (15g)',
      type: 'sauce',
      amountGrams: 15,
      caloriesKcal: 32,
      proteinG: 0.5,
      carbsG: 7.5,
      fatG: 0,
      fiberG: 0,
    });
  }

  if (!excludesSugar && (q.includes('gula pasir') || q.includes('pakai gula') || q.includes('dengan gula') || q.includes('tambah gula'))) {
    detectedExtras.push({
      id: 'gula_pasir',
      extraId: 'gula_pasir',
      name: isEn ? 'Granulated / Palm Sugar (10g)' : 'Gula Pasir / Gula Aren (10g)',
      nameEn: 'Sugar (10g)',
      type: 'other',
      amountGrams: 10,
      caloriesKcal: 39,
      proteinG: 0,
      carbsG: 10.0,
      fatG: 0,
      fiberG: 0,
    });
  }

  const preservedAttributes: FoodAttributeProfile = {
    cut: attrs.proteinCut,
    skinState: attrs.skinState,
    boneState: attrs.boneState,
    eggPart: attrs.eggPart,
    brand: detectedBrand,
    variant: attrs.requestedVariants[0],
    cookingMethod: detectedMethod,
    weightState: detectedState,
    negativeModifiers: attrs.negativeModifiers.length > 0 ? attrs.negativeModifiers : undefined,
  };

  // 5. Pencocokan Terstruktur Database-First (Tahap 1 Exact Match & Tahap 2 Semantic Search)
  const evaluation = attrs.isCompositeOrComplexDish
    ? { bestCandidate: undefined, brandFamilyCandidates: [], attributeConflicts: [], hadVariantConflict: false, hadBrandMatch: false }
    : evaluateDatabaseCandidates(attrs, lang);

  // KASUS A: Brand memiliki beberapa varian dan pengguna BELUM menyebut varian/rasa (misal: "Ultra Milk" saja)
  if (
    !attrs.isCompositeOrComplexDish &&
    evaluation.brandFamilyCandidates.length > 1 &&
    attrs.requestedVariants.length === 0
  ) {
    const candidateOptions: ProductCandidateOption[] = evaluation.brandFamilyCandidates.map((c) => {
      const ref = c.item.isBeverage ? c.item.raw : c.item.cooked;
      return {
        foodKey: c.key,
        displayName: isEn ? c.item.nameEn : c.item.nameId,
        brand: c.item.brand,
        variant: c.item.variant,
        packSizeLabel: c.item.defaultVolumeMl ? `${c.item.defaultVolumeMl} ml` : `${c.item.defaultServingGrams} g`,
        caloriesPer100: ref.caloriesKcal,
        proteinPer100: ref.proteinG,
        carbsPer100: ref.carbsG,
        fatPer100: ref.fatG,
        unitLabel: c.item.isBeverage ? '100ml' : '100g',
        confidenceScore: c.score,
        sourceLabel: c.item.source === 'BrandLabel' ? (isEn ? 'Official Label' : 'Label Resmi') : c.item.source,
      };
    });

    return {
      normalizedName: rawQuery,
      originalQuery: rawQuery,
      itemKind: attrs.isBeverageOrPackagedContext ? 'beverage' : 'food',
      detectedBrand,
      detectedWeightGrams,
      detectedVolumeMl,
      detectedServingUnit,
      hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
      category: 'beverage',
      cookingMethod: 'mentah',
      weightState: 'raw',
      detectedExtras,
      foodAttributes: preservedAttributes,
      isAmbiguous: true,
      ambiguityQuestion: isEn
        ? `Which ${attrs.brand || 'product'} variant did you consume?`
        : `Varian ${attrs.brand || 'produk'} mana yang Anda konsumsi?`,
      clarificationOptions: candidateOptions.map((c) => c.displayName),
      candidateOptions,
      confidence: 'medium',
      matchingConfidenceScore: 65,
      matchTier: 2,
      searchStage: 'user_clarification',
      requiresAiFallback: false,
      explanation: isEn
        ? 'Multiple variants with different nutrition labels exist for this brand. Please choose the exact flavor/variant.'
        : 'Terdapat beberapa varian produk dengan nilai gizi berbeda. Pilih varian yang tepat agar tidak tertukar.',
    };
  }

  // KASUS B: Produk kemasan / varian spesifik diminta pengguna NAMUN TIDAK ADA kecocokan varian yang valid!
  // ATURAN MUTLAK: Jangan diam-diam menggantinya dengan Full Cream atau varian lain!
  if (
    !attrs.isCompositeOrComplexDish &&
    !evaluation.bestCandidate &&
    (evaluation.hadVariantConflict || (attrs.isPackagedProductQuery && !attrs.isCompositeOrComplexDish))
  ) {
    const requestedVariantLabel =
      attrs.requestedVariants.length > 0
        ? attrs.requestedVariants.map((v) => v.replace(/^custom_/, '').replace(/_/g, ' ')).join(', ')
        : undefined;

    const availableVariants: ProductCandidateOption[] = evaluation.brandFamilyCandidates.map((c) => {
      const ref = c.item.isBeverage ? c.item.raw : c.item.cooked;
      return {
        foodKey: c.key,
        displayName: isEn ? c.item.nameEn : c.item.nameId,
        brand: c.item.brand,
        variant: c.item.variant,
        packSizeLabel: c.item.defaultVolumeMl ? `${c.item.defaultVolumeMl} ml` : `${c.item.defaultServingGrams} g`,
        caloriesPer100: ref.caloriesKcal,
        proteinPer100: ref.proteinG,
        carbsPer100: ref.carbsG,
        fatPer100: ref.fatG,
        unitLabel: c.item.isBeverage ? '100ml' : '100g',
        confidenceScore: c.score,
        sourceLabel: c.item.source === 'BrandLabel' ? (isEn ? 'Official Label' : 'Label Resmi') : c.item.source,
      };
    });

    const notFoundReason = isEn
      ? `Exact match for "${rawQuery}" was not found in the primary database. Other variants (such as Full Cream or plain) are not substituted automatically.`
      : `Kecocokan persis untuk "${rawQuery}" belum ditemukan di database utama. Sistem tidak menggunakan varian lain (seperti Full Cream) sebagai pengganti.`;

    return {
      normalizedName: rawQuery,
      originalQuery: rawQuery,
      itemKind: attrs.isBeverageOrPackagedContext ? 'beverage' : options?.itemKindHint || 'food',
      detectedBrand,
      detectedVariant: requestedVariantLabel,
      detectedPackSizeLabel: attrs.packSizeLabel,
      detectedBarcode: attrs.barcode,
      detectedWeightGrams,
      detectedVolumeMl,
      detectedServingUnit,
      hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
      category: attrs.isBeverageOrPackagedContext ? 'beverage' : 'mixed_food',
      cookingMethod: attrs.isBeverageOrPackagedContext ? 'mentah' : detectedMethod,
      weightState: attrs.isBeverageOrPackagedContext ? 'raw' : detectedState,
      detectedExtras,
      foodAttributes: preservedAttributes,
      isAmbiguous: false,
      candidateOptions: availableVariants.length > 0 ? availableVariants : undefined,
      confidence: 'low',
      matchingConfidenceScore: 0,
      matchTier: 4,
      searchStage: 'ai_estimation',
      requiresAiFallback: true,
      exactMatchNotFound: true,
      differenceNotice: notFoundReason,
      specificProductNotFound: true,
      notFoundReason,
      explanation: notFoundReason,
    };
  }

  // KASUS C: Kecocokan Database Tingkat 1 (Exact Match) atau Tingkat 2 (Semantic Search) berhasil dengan atribut cocok!
  if (evaluation.bestCandidate) {
    const matched = evaluation.bestCandidate;
    const item = matched.item;
    const isBev = Boolean(item.isBeverage || item.category === 'beverage' || item.category === 'hydration');
    const resolvedMethod: CookingMethod = isBev ? 'mentah' : detectedMethod;
    const resolvedState: WeightState = isBev ? 'raw' : detectedState;
    const isWaterHydration = Boolean(item.isWaterHydration || matched.key === 'air_putih');

    if (isBev && !detectedWeightGrams && item.defaultServingGrams) {
      detectedWeightGrams = item.defaultServingGrams;
      detectedVolumeMl = item.defaultVolumeMl || item.defaultServingGrams;
      if (!detectedServingUnit) {
        detectedServingUnit = (item.servingUnit as ExtractedQueryAttributes['detectedServingUnit']) || 'ml';
      }
    }

    const ref = isWaterHydration
      ? { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
      : { ...(resolvedState === 'raw' ? item.raw : item.cooked) };

    const normalizedName = isEn ? item.nameEn : item.nameId;
    const dataSource: NutritionDataSource =
      item.dataSource || (item.source === 'BrandLabel' ? 'brand_label' : 'database_reference');
    const sourceLabel =
      item.source === 'BrandLabel'
        ? isEn
          ? `Official Label (${item.brand || 'Product'})`
          : `Label Resmi (${item.brand || 'Produk'})`
        : isEn
        ? `Verified Database (${item.source})`
        : `Database Terverifikasi (${item.source})`;

    let isAmbiguous = false;
    let ambiguityQuestion: string | undefined;
    let clarificationOptions: string[] | undefined;

    const hasExplicitContext =
      attrs.hasExplicitWeightInQuery ||
      resolvedMethod !== 'kukus' ||
      detectedExtras.length > 0 ||
      q.split(' ').length > 2 ||
      isBev ||
      attrs.skinState !== 'unspecified' ||
      attrs.eggPart !== 'unspecified';

    if (!hasExplicitContext) {
      if (q === 'ayam' || q === 'chicken') {
        isAmbiguous = true;
        ambiguityQuestion = isEn ? 'Which chicken cut and preparation?' : 'Bagian ayam mana dan bagaimana cara memasaknya?';
        clarificationOptions = isEn
          ? ['Skinless Chicken Breast (Boiled/Grilled)', 'Chicken Breast with Skin (Grilled)', 'Breaded Fried Chicken Breast', 'Skinless Chicken Thigh']
          : ['Dada Ayam Fillet Tanpa Kulit', 'Dada Ayam dengan Kulit Panggang', 'Dada Ayam Goreng Tepung', 'Paha Ayam Tanpa Kulit'];
      } else if (q === 'nasi' || q === 'rice') {
        isAmbiguous = true;
        ambiguityQuestion = isEn ? 'What type of rice?' : 'Jenis nasi apa yang Anda konsumsi?';
        clarificationOptions = isEn
          ? ['Steamed White Rice (Cooked)', 'Brown Rice (Cooked)', 'Raw White Rice']
          : ['Nasi Putih Matang', 'Nasi Merah Matang', 'Beras Putih Mentah'];
      } else if (q === 'tahu' || q === 'tofu') {
        isAmbiguous = true;
        ambiguityQuestion = isEn ? 'What type of tofu and cooking method?' : 'Jenis tahu apa dan bagaimana cara memasaknya?';
        clarificationOptions = isEn
          ? ['Firm White Tofu (Steamed / Soup)', 'Fried White Tofu', 'Yellow Tofu']
          : ['Tahu Putih Kukus / Sup', 'Tahu Putih Goreng', 'Tahu Kuning (Kediri)'];
      } else if (q === 'tempe' || q === 'tempeh') {
        isAmbiguous = true;
        ambiguityQuestion = isEn ? 'How is the tempeh prepared?' : 'Bagaimana tempe ini disiapkan?';
        clarificationOptions = isEn
          ? ['Steamed / Air-Fried Tempeh', 'Standard Fried Tempeh', 'Battered Tempeh (Mendoan)']
          : ['Tempe Kukus / Air-Fryer', 'Tempe Goreng Biasa', 'Tempe Goreng Tepung (Mendoan)'];
      } else if (q === 'telur' || q === 'egg') {
        isAmbiguous = true;
        ambiguityQuestion = isEn ? 'How is the egg prepared?' : 'Bagaimana telur ini disajikan?';
        clarificationOptions = isEn
          ? ['Whole Boiled Egg', 'Sunny Side Up / Fried Egg', 'Egg Whites Only']
          : ['Telur Ayam Rebus Utuh', 'Telur Ceplok / Dadar Goreng', 'Telur Putih Saja'];
      }
    }

    const confidence: 'high' | 'medium' | 'low' = isAmbiguous ? 'medium' : 'high';
    const explanation = isEn
      ? `Matched in ${sourceLabel} as "${normalizedName}" (${isBev ? 'per 100ml' : resolvedState}, ${COOKING_METHOD_MODIFIERS[resolvedMethod].labelEn}${
          detectedWeightGrams ? `, ${detectedWeightGrams}${isBev ? 'ml' : 'g'}` : ''
        }).`
      : `Cocok di ${sourceLabel} sebagai "${normalizedName}" (${isBev ? 'basis per 100ml' : resolvedState === 'raw' ? 'ditimbang mentah' : 'ditimbang matang'}, ${
          COOKING_METHOD_MODIFIERS[resolvedMethod].labelId
        }${detectedWeightGrams ? `, ${detectedWeightGrams}${isBev ? 'ml' : 'g'}` : ''}).`;

    const result: FoodIdentificationResult = {
      normalizedName,
      originalQuery: rawQuery,
      itemKind: isBev ? 'beverage' : 'food',
      detectedFoodKey: matched.key,
      detectedWeightGrams,
      detectedVolumeMl,
      detectedServingUnit,
      detectedBrand: item.brand || detectedBrand,
      detectedVariant: item.variant,
      detectedPackSizeLabel: attrs.packSizeLabel,
      detectedBarcode: attrs.barcode,
      hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
      isWaterHydration,
      category: item.category,
      cookingMethod: resolvedMethod,
      weightState: resolvedState,
      detectedExtras,
      foodAttributes: {
        ...preservedAttributes,
        cut: item.proteinCut || preservedAttributes.cut,
        skinState: item.skinState || preservedAttributes.skinState,
        boneState: item.boneState || preservedAttributes.boneState,
        eggPart: item.eggPart || preservedAttributes.eggPart,
      },
      isAmbiguous,
      ambiguityQuestion,
      clarificationOptions,
      confidence,
      matchingConfidenceScore: matched.score,
      matchTier: matched.matchTier,
      searchStage: isAmbiguous ? 'user_clarification' : matched.searchStage,
      dataSource,
      sourceLabel,
      requiresAiFallback: false,
      exactMatchNotFound: false,
      referencePer100g: ref,
      explanation,
    };

    if (!isAmbiguous && rawQuery) {
      setCachedFoodAnalysis(
        {
          query: rawQuery,
          brandOrLabel: options?.brandOrLabel,
          itemKind: options?.itemKindHint || result.itemKind,
          language: lang,
        },
        result
      );
    }

    return result;
  }

  // KASUS D: Air putih murni
  if (q.includes('air putih') || q.includes('air mineral') || q === 'water' || q === 'mineral water') {
    const waterResult: FoodIdentificationResult = {
      normalizedName: isEn ? 'Plain Mineral Water' : 'Air Putih / Air Mineral',
      originalQuery: rawQuery,
      itemKind: 'beverage',
      detectedFoodKey: 'air_putih',
      detectedWeightGrams: detectedWeightGrams || 500,
      detectedVolumeMl: detectedVolumeMl || 500,
      detectedServingUnit: detectedServingUnit || 'ml',
      hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
      isWaterHydration: true,
      category: 'hydration',
      cookingMethod: 'mentah',
      weightState: 'raw',
      detectedExtras: [],
      foodAttributes: preservedAttributes,
      isAmbiguous: false,
      confidence: 'high',
      matchingConfidenceScore: 100,
      matchTier: 1,
      searchStage: 'exact_match',
      dataSource: 'database_reference',
      sourceLabel: isEn ? 'Verified Database (Kemenkes)' : 'Database Terverifikasi (Kemenkes)',
      requiresAiFallback: false,
      exactMatchNotFound: false,
      referencePer100g: { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
      explanation: isEn
        ? 'Pure mineral water (0 kcal). Automatically logged to daily hydration.'
        : 'Air putih murni (0 kkal). Otomatis ditambahkan ke target hidrasi harian.',
    };
    return waterResult;
  }

  // KASUS E: Kecocokan persis tidak ditemukan (termasuk perbedaan atribut seperti "dengan kulit"), makanan kompleks,
  // atau makanan bebas -> Mempertahankan nama asli & atribut, lalu lanjut ke Tahap 3/4 Smart Search Fallback!
  const inferredBeverage = Boolean(
    attrs.isBeverageOrPackagedContext &&
      (q.includes('whey') ||
        q.includes('susu') ||
        q.includes('milk') ||
        q.includes('jus') ||
        q.includes('juice') ||
        q.includes('kopi') ||
        q.includes('coffee') ||
        q.includes('teh') ||
        q.includes('tea'))
  );

  const conflictReason = evaluation.attributeConflicts[0]?.reason;
  const differenceNotice = conflictReason
    ? isEn
      ? `Exact match for "${rawQuery}" was not found in the primary database (${conflictReason}). Proceeding with attribute-aware estimation.`
      : `Kecocokan persis untuk "${rawQuery}" belum ditemukan di database utama (${conflictReason}). Sistem mempertahankan atribut Anda dan melanjutkan ke estimasi nutrisi lanjutan.`
    : isEn
    ? `Exact match for "${rawQuery}" is not in the primary database. Continuing with external database search / AI nutrition estimation.`
    : `Kecocokan persis untuk "${rawQuery}" belum tersedia di database utama. Melanjutkan pencarian lanjutan dan estimasi nutrisi AI sesuai input Anda.`;

  return {
    normalizedName: rawQuery,
    originalQuery: rawQuery,
    itemKind: inferredBeverage ? 'beverage' : options?.itemKindHint || 'food',
    detectedFoodKey: undefined,
    detectedWeightGrams,
    detectedVolumeMl,
    detectedServingUnit,
    detectedBrand,
    detectedPackSizeLabel: attrs.packSizeLabel,
    detectedBarcode: attrs.barcode,
    hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
    category: inferredBeverage ? 'beverage' : 'mixed_food',
    cookingMethod: inferredBeverage ? 'mentah' : detectedMethod,
    weightState: inferredBeverage ? 'raw' : detectedState,
    detectedExtras,
    foodAttributes: preservedAttributes,
    isAmbiguous: false,
    confidence: 'low',
    matchingConfidenceScore: 0,
    matchTier: 4,
    searchStage: 'ai_estimation',
    requiresAiFallback: true,
    exactMatchNotFound: true,
    differenceNotice,
    explanation: differenceNotice,
  };
}

/**
 * 6. PERHITUNGAN PROGRESS NUTRISI HARIAN TERHADAP TARGET PENGGUNA
 * Membandingkan total konsumsi hari ini dengan target TDEE & makronutrien pengguna.
 * Menghitung persentase, sisa kebutuhan, status terlampaui, dan indikator serat independen.
 */
export interface DailyNutritionProgress {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  consumedFiber: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetFiber: number;
  caloriesPercent: number;
  proteinPercent: number;
  carbsPercent: number;
  fatPercent: number;
  fiberPercent: number;
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  remainingFiber: number;
  isOverCalories: boolean;
  overCaloriesAmount: number;
  isOverProtein: boolean;
  overProteinAmount: number;
  isOverCarbs: boolean;
  overCarbsAmount: number;
  isOverFat: boolean;
  overFatAmount: number;
  isPaused?: boolean;
}

export function calculateDailyNutritionProgress(
  mealLog: DailyMealLog | undefined,
  targets: MacronutrientTargets
): DailyNutritionProgress {
  const consumedCalories = mealLog ? Math.round(mealLog.totalCalories) : 0;
  const consumedProtein = mealLog ? parseFloat(mealLog.totalProtein.toFixed(1)) : 0;
  const consumedCarbs = mealLog ? parseFloat(mealLog.totalCarbs.toFixed(1)) : 0;
  const consumedFat = mealLog ? parseFloat(mealLog.totalFat.toFixed(1)) : 0;
  const consumedFiber = mealLog ? parseFloat(mealLog.totalFiber.toFixed(1)) : 0;

  if (targets.isPaused || !Number.isFinite(targets.dailyCalories) || targets.dailyCalories <= 0) {
    return {
      consumedCalories,
      consumedProtein,
      consumedCarbs,
      consumedFat,
      consumedFiber,
      targetCalories: 0,
      targetProtein: 0,
      targetCarbs: 0,
      targetFat: 0,
      targetFiber: 0,
      caloriesPercent: 0,
      proteinPercent: 0,
      carbsPercent: 0,
      fatPercent: 0,
      fiberPercent: 0,
      remainingCalories: 0,
      remainingProtein: 0,
      remainingCarbs: 0,
      remainingFat: 0,
      remainingFiber: 0,
      isOverCalories: false,
      overCaloriesAmount: 0,
      isOverProtein: false,
      overProteinAmount: 0,
      isOverCarbs: false,
      overCarbsAmount: 0,
      isOverFat: false,
      overFatAmount: 0,
      isPaused: true,
    };
  }

  const targetCalories = Math.round(targets.dailyCalories);
  const targetProtein = Math.max(1, Math.round(targets.proteinGrams));
  const targetCarbs = Math.max(1, Math.round(targets.carbGrams));
  const targetFat = Math.max(1, Math.round(targets.fatGrams));

  // Rekomendasi serat pangan klinis (WHO & AHA: ~14g per 1000 kkal, minimum 25g)
  const targetFiber = Math.max(25, Math.round((targetCalories / 1000) * 14));

  const caloriesPercent = Math.round((consumedCalories / targetCalories) * 100);
  const proteinPercent = Math.round((consumedProtein / targetProtein) * 100);
  const carbsPercent = Math.round((consumedCarbs / targetCarbs) * 100);
  const fatPercent = Math.round((consumedFat / targetFat) * 100);
  const fiberPercent = Math.round((consumedFiber / targetFiber) * 100);

  const remainingCalories = Math.max(0, targetCalories - consumedCalories);
  const remainingProtein = Math.max(0, parseFloat((targetProtein - consumedProtein).toFixed(1)));
  const remainingCarbs = Math.max(0, parseFloat((targetCarbs - consumedCarbs).toFixed(1)));
  const remainingFat = Math.max(0, parseFloat((targetFat - consumedFat).toFixed(1)));
  const remainingFiber = Math.max(0, parseFloat((targetFiber - consumedFiber).toFixed(1)));

  const isOverCalories = consumedCalories > targetCalories;
  const overCaloriesAmount = isOverCalories ? consumedCalories - targetCalories : 0;

  const isOverProtein = consumedProtein > targetProtein;
  const overProteinAmount = isOverProtein ? parseFloat((consumedProtein - targetProtein).toFixed(1)) : 0;

  const isOverCarbs = consumedCarbs > targetCarbs;
  const overCarbsAmount = isOverCarbs ? parseFloat((consumedCarbs - targetCarbs).toFixed(1)) : 0;

  const isOverFat = consumedFat > targetFat;
  const overFatAmount = isOverFat ? parseFloat((consumedFat - targetFat).toFixed(1)) : 0;

  return {
    consumedCalories,
    consumedProtein,
    consumedCarbs,
    consumedFat,
    consumedFiber,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    targetFiber,
    caloriesPercent,
    proteinPercent,
    carbsPercent,
    fatPercent,
    fiberPercent,
    remainingCalories,
    remainingProtein,
    remainingCarbs,
    remainingFat,
    remainingFiber,
    isOverCalories,
    overCaloriesAmount,
    isOverProtein,
    overProteinAmount,
    isOverCarbs,
    overCarbsAmount,
    isOverFat,
    overFatAmount,
    isPaused: false,
  };
}

