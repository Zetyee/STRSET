import { MuscleGrowthStrategy, UserAssessment, UserProfile } from '../types';
import { BodyCompositionEntry } from '../types/bodyComposition';
import {
  ActivityLevel,
  BmiScreeningCategory,
  BodyCompValidityStatus,
  MacronutrientTargets,
  NutritionSafetyDataStatus,
  NutritionSafetyGuardReport,
  NutritionSafetyWarning,
  WeightTrendDirection,
} from '../types/nutrition';

export const BODY_COMP_EXPIRATION_DAYS = 90;

export interface BodyCompositionValidityResult {
  status: BodyCompValidityStatus;
  bodyFatPercent?: number;
  fatFreeMassKg?: number;
  source?: string;
  ageDays?: number;
  reason?: string;
}

export interface NutritionInputValidationResult {
  isValid: boolean;
  hasWeightAndHeight: boolean;
  hasAge: boolean;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  targetWeightKg?: number;
  gender: 'male' | 'female' | 'other';
  bmi?: number;
  bmiScreening: BmiScreeningCategory;
  blockingIssues: NutritionSafetyWarning[];
}

export interface IndividualizedCalorieBounds {
  minSafeCalories: number;
  maxSafeCalories: number;
  maxSafeDeficitKcal: number;
  maxSafeSurplusKcal: number;
  neutralizeDeficit: boolean;
}

export interface MacroCalorieConsistencyResult {
  isConsistent: boolean;
  computedCaloriesFromMacros: number;
  calorieMismatchKcal: number;
  issues: NutritionSafetyWarning[];
}

function isProfileObject(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null
): userOrAssessment is Partial<UserProfile> {
  if (!userOrAssessment || typeof userOrAssessment !== 'object') return false;
  return (
    'assessment' in userOrAssessment ||
    'latestBodyComposition' in userOrAssessment ||
    'bodyCompositionHistory' in userOrAssessment ||
    'activePhysicalGoal' in userOrAssessment ||
    'id' in userOrAssessment
  );
}

export function classifyBmiScreening(bmi?: number): BmiScreeningCategory {
  if (typeof bmi !== 'number' || !Number.isFinite(bmi) || bmi <= 0) return 'unknown';
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

function resolveEntryTimestampMs(entry: Partial<BodyCompositionEntry>): number | undefined {
  if (typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp) && entry.timestamp > 0) {
    return entry.timestamp;
  }
  if (typeof entry.date === 'string' && entry.date.trim().length > 0) {
    const parsed = Date.parse(entry.date);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return undefined;
}

/**
 * Audits latest/premium body composition entry against current biometrics AND temporal freshness (<= 90 days).
 * Prevents stale, expired, or drifted body fat / lean mass values from silently skewing Katch-McArdle BMR or AI goals.
 */
export function evaluateBodyCompositionValidity(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null,
  fallbackWeightKg?: number,
  referenceNowMs: number = Date.now(),
  lang: string = 'id'
): BodyCompositionValidityResult {
  const isEn = lang === 'en';
  if (!userOrAssessment) {
    return {
      status: 'missing',
      reason: isEn ? 'Body composition has not been measured yet.' : 'Komposisi tubuh belum diukur.',
    };
  }

  const isUser = isProfileObject(userOrAssessment);
  const user = isUser ? userOrAssessment : undefined;
  const assessment = isUser ? user?.assessment : (userOrAssessment as Partial<UserAssessment>);
  const candidateEntry = user?.latestBodyComposition || assessment?.premiumBodyComp;

  if (!candidateEntry?.metrics) {
    return {
      status: 'missing',
      reason: isEn ? 'Body fat % has not been measured yet.' : 'Persentase lemak tubuh belum diukur.',
    };
  }

  const rawWeight = assessment?.weightKg;
  const validWeightKg =
    typeof rawWeight === 'number' && Number.isFinite(rawWeight) && rawWeight >= 25 && rawWeight <= 300
      ? rawWeight
      : typeof fallbackWeightKg === 'number' && Number.isFinite(fallbackWeightKg) && fallbackWeightKg >= 25 && fallbackWeightKg <= 300
      ? fallbackWeightKg
      : undefined;

  const entryTs = resolveEntryTimestampMs(candidateEntry);
  let ageDays: number | undefined;
  if (entryTs !== undefined) {
    const diffDays = (referenceNowMs - entryTs) / (1000 * 60 * 60 * 24);
    ageDays = Number(diffDays.toFixed(1));
    if (diffDays < -2) {
      return {
        status: 'inconsistent',
        ageDays,
        reason: isEn
          ? 'Body composition measurement date is invalid (future timestamp).'
          : 'Tanggal pengukuran komposisi tubuh tidak valid (berada di masa depan).',
      };
    }
    if (diffDays > BODY_COMP_EXPIRATION_DAYS) {
      return {
        status: 'expired',
        ageDays: Math.floor(diffDays),
        reason: isEn
          ? `Body composition measurement is ${Math.floor(diffDays)} days old (exceeds ${BODY_COMP_EXPIRATION_DAYS}-day validity window).`
          : `Data komposisi tubuh sudah berusia ${Math.floor(diffDays)} hari (melebihi batas validitas ${BODY_COMP_EXPIRATION_DAYS} hari) dan perlu diukur ulang.`,
      };
    }
  }

  // Cross-check weight drift between recorded body comp and active profile weight
  const entryWeight = candidateEntry.weightKg;
  if (validWeightKg !== undefined && typeof entryWeight === 'number' && Number.isFinite(entryWeight) && entryWeight > 20) {
    const allowedWeightDriftKg = Math.max(2.5, validWeightKg * 0.04);
    if (Math.abs(entryWeight - validWeightKg) > allowedWeightDriftKg) {
      return {
        status: 'inconsistent',
        ageDays,
        reason: isEn
          ? `Body composition weight (${entryWeight} kg) differs meaningfully from current profile weight (${validWeightKg} kg).`
          : `Berat badan pada data komposisi tubuh (${entryWeight} kg) berbeda bermakna dari berat profil saat ini (${validWeightKg} kg).`,
      };
    }
  }

  const currentHeight = assessment?.heightCm;
  const entryHeight = candidateEntry.heightCm;
  if (
    typeof currentHeight === 'number' &&
    Number.isFinite(currentHeight) &&
    currentHeight >= 100 &&
    typeof entryHeight === 'number' &&
    Number.isFinite(entryHeight) &&
    entryHeight >= 100 &&
    Math.abs(entryHeight - currentHeight) > 3
  ) {
    return {
      status: 'inconsistent',
      ageDays,
      reason: isEn
        ? 'Height on body composition record does not match current profile height.'
        : 'Tinggi badan pada catatan komposisi tubuh tidak konsisten dengan profil saat ini.',
    };
  }

  if (
    candidateEntry.gender &&
    (assessment?.gender === 'male' || assessment?.gender === 'female') &&
    candidateEntry.gender !== assessment.gender
  ) {
    return {
      status: 'inconsistent',
      ageDays,
      reason: isEn
        ? 'Gender on body composition record differs from current profile.'
        : 'Jenis kelamin pada catatan komposisi tubuh tidak sesuai dengan profil saat ini.',
    };
  }

  const rawBf = candidateEntry.metrics.bodyFatPercent;
  const rawLbm = candidateEntry.metrics.fatFreeMassKg;
  const validBf =
    typeof rawBf === 'number' && Number.isFinite(rawBf) && rawBf >= 4 && rawBf <= 60
      ? Number(rawBf.toFixed(1))
      : undefined;

  const refWeightForLbm = validWeightKg ?? entryWeight;
  const isPlausibleRawLbm =
    typeof rawLbm === 'number' &&
    Number.isFinite(rawLbm) &&
    rawLbm > 20 &&
    (refWeightForLbm === undefined ||
      (rawLbm <= refWeightForLbm * 0.96 &&
        rawLbm >= refWeightForLbm * 0.35 &&
        (validBf === undefined || Math.abs(rawLbm - refWeightForLbm * (1 - validBf / 100)) <= 3.5)));

  const validLbm = isPlausibleRawLbm
    ? Number(rawLbm!.toFixed(1))
    : validBf !== undefined && refWeightForLbm !== undefined
    ? Number((refWeightForLbm * (1 - validBf / 100)).toFixed(1))
    : undefined;

  if (validBf === undefined && validLbm === undefined) {
    return {
      status: 'inconsistent',
      ageDays,
      reason: isEn
        ? 'Measured body fat or fat-free mass values fall outside physiological bounds.'
        : 'Nilai persentase lemak tubuh atau massa bebas lemak berada di luar rentang fisiologis yang valid.',
    };
  }

  return {
    status: 'valid',
    bodyFatPercent: validBf,
    fatFreeMassKg: validLbm,
    source: candidateEntry.metrics.methodUsed || candidateEntry.metrics.methodLabel,
    ageDays,
  };
}

/**
 * Analyzes weight change history across bodyCompositionHistory and current weight.
 */
export function analyzeWeightHistory(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null,
  currentWeightKg?: number
): NutritionSafetyGuardReport['weightTrend'] {
  if (!isProfileObject(userOrAssessment)) {
    return { direction: 'unknown' };
  }
  const history = Array.isArray(userOrAssessment.bodyCompositionHistory)
    ? userOrAssessment.bodyCompositionHistory
    : [];

  const validPoints = history
    .map((entry) => ({
      weightKg: entry.weightKg,
      ts: resolveEntryTimestampMs(entry),
    }))
    .filter(
      (p): p is { weightKg: number; ts: number } =>
        typeof p.weightKg === 'number' &&
        Number.isFinite(p.weightKg) &&
        p.weightKg >= 25 &&
        p.weightKg <= 300 &&
        p.ts !== undefined
    )
    .sort((a, b) => a.ts - b.ts);

  if (validPoints.length === 0) {
    return { direction: 'unknown' };
  }

  const baseline = validPoints[0];
  const latest = validPoints[validPoints.length - 1];
  const effectiveLatestWeight =
    typeof currentWeightKg === 'number' && Number.isFinite(currentWeightKg) && currentWeightKg >= 25 && currentWeightKg <= 300
      ? currentWeightKg
      : latest.weightKg;

  if (validPoints.length < 2 && Math.abs(effectiveLatestWeight - baseline.weightKg) < 0.2) {
    return { direction: 'stable', deltaKg: 0, daysSpan: 0, weeklyRateKg: 0, isRapidChange: false };
  }

  const spanMs = Math.max(0, latest.ts - baseline.ts);
  const daysSpan = Math.max(1, Math.round(spanMs / (1000 * 60 * 60 * 24)));
  const deltaKg = Number((effectiveLatestWeight - baseline.weightKg).toFixed(1));
  const weeks = Math.max(1, daysSpan / 7);
  const weeklyRateKg = Number((deltaKg / weeks).toFixed(2));
  const direction: WeightTrendDirection =
    deltaKg <= -0.8 ? 'losing' : deltaKg >= 0.8 ? 'gaining' : 'stable';

  // Weekly change > ~1.25 kg/week or > 1.5% body weight/week signals rapid shift worth monitoring
  const pctPerWeek = (Math.abs(weeklyRateKg) / Math.max(35, baseline.weightKg)) * 100;
  const isRapidChange = Math.abs(weeklyRateKg) > 1.25 || pctPerWeek > 1.5;

  return {
    direction,
    deltaKg,
    daysSpan,
    weeklyRateKg,
    isRapidChange,
  };
}

/**
 * Strictly validates core biometrics before allowing any nutrition calculation to proceed.
 * Never fabricates silent defaults (like 170cm / 68kg / 25yo) when invalid or incomplete data exists.
 */
export function validateNutritionInputs(
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null,
  lang: string = 'id'
): NutritionInputValidationResult {
  const isEn = lang === 'en';
  const isUser = isProfileObject(userOrAssessment);
  const assessment = isUser ? userOrAssessment.assessment : (userOrAssessment as Partial<UserAssessment> | undefined);

  const blockingIssues: NutritionSafetyWarning[] = [];

  const rawAge = assessment?.age;
  const rawHeight = assessment?.heightCm;
  const rawWeight = assessment?.weightKg;
  const rawTargetWeight = assessment?.targetWeightKg;
  const gender: 'male' | 'female' | 'other' =
    assessment?.gender === 'female' || assessment?.gender === 'other' ? assessment.gender : 'male';

  const hasValidAge =
    typeof rawAge === 'number' && Number.isFinite(rawAge) && rawAge >= 10 && rawAge <= 95;
  const hasValidHeight =
    typeof rawHeight === 'number' && Number.isFinite(rawHeight) && rawHeight >= 100 && rawHeight <= 250;
  const hasValidWeight =
    typeof rawWeight === 'number' && Number.isFinite(rawWeight) && rawWeight >= 25 && rawWeight <= 300;

  if (!hasValidHeight) {
    blockingIssues.push({
      code: rawHeight === undefined || rawHeight === null ? 'MISSING_HEIGHT' : 'INVALID_HEIGHT',
      severity: 'critical',
      title: isEn ? 'Height data is missing or invalid' : 'Data tinggi badan belum lengkap atau tidak valid',
      message: isEn
        ? 'Automatic calorie and macro calculation is paused until a valid height (100–250 cm) is confirmed.'
        : 'Perhitungan otomatis kalori dan makro dihentikan sementara hingga tinggi badan valid (100–250 cm) dikonfirmasi.',
    });
  }

  if (!hasValidWeight) {
    blockingIssues.push({
      code: rawWeight === undefined || rawWeight === null ? 'MISSING_WEIGHT' : 'INVALID_WEIGHT',
      severity: 'critical',
      title: isEn ? 'Body weight data is missing or invalid' : 'Data berat badan belum lengkap atau tidak valid',
      message: isEn
        ? 'Automatic calorie and macro calculation is paused until a valid weight (25–300 kg) is confirmed.'
        : 'Perhitungan otomatis kalori dan makro dihentikan sementara hingga berat badan valid (25–300 kg) dikonfirmasi.',
    });
  }

  if (rawAge !== undefined && rawAge !== null && !hasValidAge) {
    blockingIssues.push({
      code: 'INVALID_AGE',
      severity: 'critical',
      title: isEn ? 'Age data is invalid' : 'Data usia tidak valid',
      message: isEn
        ? 'Age must be between 10 and 95 years before automatic nutrition calculation can proceed.'
        : 'Usia harus berada pada rentang 10–95 tahun sebelum perhitungan nutrisi otomatis dapat dilanjutkan.',
    });
  } else if (rawAge === undefined || rawAge === null) {
    blockingIssues.push({
      code: 'MISSING_AGE',
      severity: 'critical',
      title: isEn ? 'Age data is incomplete' : 'Data usia belum lengkap',
      message: isEn
        ? 'Confirm your age so age-appropriate safety limits (including under-18 growth safeguards) can be verified.'
        : 'Konfirmasi usia Anda agar batas keamanan sesuai usia (termasuk perlindungan pertumbuhan <18 tahun) dapat diterapkan.',
    });
  }

  let validTargetWeight: number | undefined;
  if (rawTargetWeight !== undefined && rawTargetWeight !== null) {
    if (typeof rawTargetWeight !== 'number' || !Number.isFinite(rawTargetWeight) || rawTargetWeight < 25 || rawTargetWeight > 300) {
      blockingIssues.push({
        code: 'INVALID_TARGET_WEIGHT',
        severity: 'critical',
        title: isEn ? 'Target weight is invalid' : 'Target berat badan tidak valid',
        message: isEn
          ? 'Target body weight is outside safe physiological limits (25–300 kg). Confirm your target weight before calculating nutrition.'
          : 'Target berat badan berada di luar batas fisiologis (25–300 kg). Konfirmasi ulang target berat badan Anda sebelum perhitungan dilanjutkan.',
      });
    } else {
      validTargetWeight = rawTargetWeight;
    }
  }

  const bmi =
    hasValidHeight && hasValidWeight
      ? Number((rawWeight! / Math.pow(rawHeight! / 100, 2)).toFixed(1))
      : undefined;
  const bmiScreening = classifyBmiScreening(bmi);

  // Check physiologically incompatible target BMI (< 14.5 or extreme impossible reduction)
  if (validTargetWeight !== undefined && hasValidHeight) {
    const targetBmi = validTargetWeight / Math.pow(rawHeight! / 100, 2);
    if (targetBmi < 14.5) {
      blockingIssues.push({
        code: 'UNSAFE_TARGET_WEIGHT_PAUSE',
        severity: 'critical',
        title: isEn ? 'Target weight is medically unsafe' : 'Target berat badan tidak aman secara fisiologis',
        message: isEn
          ? `Your target weight (${validTargetWeight} kg) produces a critically low BMI (~${targetBmi.toFixed(1)}). Automatic deficit calculation is paused until a safe target weight is confirmed.`
          : `Target berat badan (${validTargetWeight} kg) menghasilkan perkiraan BMI sangat kritis (~${targetBmi.toFixed(1)}). Perhitungan otomatis dihentikan hingga target yang aman dikonfirmasi.`,
      });
    }
  }

  return {
    isValid: blockingIssues.length === 0,
    hasWeightAndHeight: hasValidHeight && hasValidWeight,
    hasAge: hasValidAge,
    age: hasValidAge ? rawAge : undefined,
    heightCm: hasValidHeight ? rawHeight : undefined,
    weightKg: hasValidWeight ? rawWeight : undefined,
    targetWeightKg: validTargetWeight,
    gender,
    bmi,
    bmiScreening,
    blockingIssues,
  };
}

/**
 * Individualized Calorie Safety Bounds — never relies on a single universal calorie cutoff for all users.
 */
export function computeIndividualizedCalorieSafetyBounds(params: {
  bmr: number;
  tdee: number;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  bmi?: number;
  strategy: MuscleGrowthStrategy;
}): IndividualizedCalorieBounds {
  const { bmr, tdee, age = 25, gender = 'male', bmi, strategy } = params;
  const isFemale = gender === 'female';
  const isUnder18 = age < 18;
  const isUnderweight = bmi !== undefined && bmi < 18.5;
  const isObese = bmi !== undefined && bmi >= 30;

  // Individualized physiological minimum calorie floor:
  // Adapts per biological sex, age (<18 growth safeguard), BMR, and TDEE rather than a single fixed 1200 kcal floor.
  let sexSpecificBaseFloor = isFemale ? (tdee < 1500 ? 1200 : 1350) : 1500;
  if (gender === 'other') {
    sexSpecificBaseFloor = tdee < 1550 ? 1300 : 1420;
  }

  let minSafeCalories = Math.max(sexSpecificBaseFloor, Math.round(tdee * 0.75));
  let maxSafeDeficitKcal = Math.min(550, Math.max(150, Math.round((tdee * 0.22) / 10) * 10));
  let maxSafeSurplusKcal = Math.min(500, Math.max(200, Math.round((tdee * 0.18) / 10) * 10));
  let neutralizeDeficit = false;

  if (isUnder18) {
    // Growth protection: never prescribe aggressive deficits or large surpluses for adolescents
    const youthMinFloor = Math.max(Math.round(bmr * 1.05), isFemale ? 1450 : 1650);
    minSafeCalories = Math.max(minSafeCalories, youthMinFloor);
    maxSafeSurplusKcal = Math.min(maxSafeSurplusKcal, 180);
    if (bmi !== undefined && bmi >= 25) {
      // Gentle moderation at most, never severe restriction
      maxSafeDeficitKcal = Math.min(180, Math.round((tdee * 0.06) / 10) * 10);
    } else {
      maxSafeDeficitKcal = 0;
      if (strategy === 'cutting') {
        neutralizeDeficit = true;
      }
    }
  }

  if (isUnderweight) {
    // Never allow negative caloric deficit when BMI indicates underweight
    neutralizeDeficit = true;
    maxSafeDeficitKcal = 0;
    minSafeCalories = Math.max(minSafeCalories, Math.round(tdee));
  }

  if (isObese && !isUnder18) {
    // Gradual fat loss ceiling (<= 20% TDEE, max 550 kcal deficit) & prevent excessive surplus on bulking
    maxSafeDeficitKcal = Math.min(550, Math.round((tdee * 0.2) / 10) * 10);
    maxSafeSurplusKcal = Math.min(maxSafeSurplusKcal, 220);
  }

  // Ensure ceiling always leaves a coherent valid interval >= minSafeCalories
  const maxSafeCalories = Math.max(minSafeCalories, Math.round(tdee + maxSafeSurplusKcal));
  minSafeCalories = Math.min(minSafeCalories, Math.round(tdee));

  return {
    minSafeCalories,
    maxSafeCalories,
    maxSafeDeficitKcal,
    maxSafeSurplusKcal,
    neutralizeDeficit,
  };
}

/**
 * Validates macronutrient and calorie mathematical & physiological consistency.
 * Catches calorie/macro mismatch (`4P + 4C + 9F !== dailyCalories`), extreme protein/fat, or unsafe calorie targets.
 */
export function validateMacroCalorieConsistency(params: {
  targets: Pick<
    MacronutrientTargets,
    'dailyCalories' | 'proteinGrams' | 'carbGrams' | 'fatGrams' | 'proteinPerKg' | 'isPaused'
  >;
  weightKg?: number;
  heightCm?: number;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  bmr?: number;
  tdee?: number;
  strategy?: MuscleGrowthStrategy;
  lang?: string;
}): MacroCalorieConsistencyResult {
  const {
    targets,
    weightKg,
    heightCm,
    age = 25,
    gender = 'male',
    bmr = 1500,
    tdee = 2000,
    strategy = 'body_recomposition',
    lang = 'id',
  } = params;
  const isEn = lang === 'en';

  if (targets.isPaused || targets.dailyCalories === 0) {
    const allZero =
      targets.dailyCalories === 0 &&
      targets.proteinGrams === 0 &&
      targets.carbGrams === 0 &&
      targets.fatGrams === 0;
    return {
      isConsistent: allZero,
      computedCaloriesFromMacros:
        targets.proteinGrams * 4 + targets.carbGrams * 4 + targets.fatGrams * 9,
      calorieMismatchKcal: 0,
      issues: [],
    };
  }

  const issues: NutritionSafetyWarning[] = [];
  const computedCaloriesFromMacros =
    Math.round(targets.proteinGrams * 4 + targets.carbGrams * 4 + targets.fatGrams * 9);
  const calorieMismatchKcal = Math.abs(computedCaloriesFromMacros - Math.round(targets.dailyCalories));

  if (
    !Number.isFinite(targets.dailyCalories) ||
    !Number.isFinite(targets.proteinGrams) ||
    !Number.isFinite(targets.carbGrams) ||
    !Number.isFinite(targets.fatGrams) ||
    targets.proteinGrams < 0 ||
    targets.carbGrams < 0 ||
    targets.fatGrams < 0
  ) {
    issues.push({
      code: 'NON_FINITE_OR_NEGATIVE_MACRO',
      severity: 'critical',
      title: isEn ? 'Invalid calorie or macro values' : 'Nilai kalori atau makro tidak valid',
      message: isEn
        ? 'Calories or macronutrients contain invalid or negative numbers.'
        : 'Nilai kalori atau makronutrien mengandung angka negatif atau tidak valid.',
    });
  }

  if (calorieMismatchKcal > 2) {
    issues.push({
      code: 'MACRO_CALORIE_MISMATCH',
      severity: 'critical',
      title: isEn ? 'Calorie and macronutrient targets are inconsistent' : 'Target kalori dan makronutrien tidak konsisten',
      message: isEn
        ? `Macro energy (${computedCaloriesFromMacros} kcal from 4P+4C+9F) does not match daily calorie target (${targets.dailyCalories} kcal).`
        : `Total energi makro (${computedCaloriesFromMacros} kkal dari 4P+4K+9L) tidak sesuai dengan target kalori (${targets.dailyCalories} kkal).`,
    });
  }

  const bmi =
    weightKg && heightCm && heightCm > 100
      ? weightKg / Math.pow(heightCm / 100, 2)
      : undefined;
  const bounds = computeIndividualizedCalorieSafetyBounds({
    bmr,
    tdee,
    age,
    gender,
    bmi,
    strategy,
  });

  if (targets.dailyCalories < bounds.minSafeCalories - 10) {
    issues.push({
      code: 'CALORIES_BELOW_INDIVIDUAL_FLOOR',
      severity: 'critical',
      title: isEn ? 'Calorie target is dangerously low for this profile' : 'Target kalori terlalu rendah untuk profil ini',
      message: isEn
        ? `Daily calories (${targets.dailyCalories} kcal) fall below the safe individualized floor (~${bounds.minSafeCalories} kcal).`
        : `Target kalori (${targets.dailyCalories} kkal) berada di bawah batas aman personal (~${bounds.minSafeCalories} kkal).`,
    });
  }

  if (targets.dailyCalories > bounds.maxSafeCalories + 20) {
    issues.push({
      code: 'CALORIES_ABOVE_SAFE_SURPLUS',
      severity: 'warning',
      title: isEn ? 'Calorie surplus exceeds safe upper range' : 'Surplus kalori melebihi rentang aman',
      message: isEn
        ? `Daily calories (${targets.dailyCalories} kcal) exceed the moderate safe surplus ceiling (~${bounds.maxSafeCalories} kcal).`
        : `Target kalori (${targets.dailyCalories} kkal) melebihi batas surplus moderat yang disarankan (~${bounds.maxSafeCalories} kkal).`,
    });
  }

  const proteinPct = targets.dailyCalories > 0 ? (targets.proteinGrams * 4) / targets.dailyCalories : 0;
  const fatPct = targets.dailyCalories > 0 ? (targets.fatGrams * 9) / targets.dailyCalories : 0;

  // Clinical reference weight for elevated BMI so obese profiles aren't falsely flagged or over-prescribed
  const idealWeightKg = heightCm && heightCm > 100 ? 24 * Math.pow(heightCm / 100, 2) : undefined;
  const refWeight =
    weightKg && idealWeightKg && bmi && bmi > 25 && weightKg > idealWeightKg
      ? idealWeightKg + 0.35 * (weightKg - idealWeightKg)
      : weightKg;
  const proteinPerRefKg = refWeight ? targets.proteinGrams / refWeight : targets.proteinPerKg;

  if (proteinPerRefKg > 2.65 || proteinPct > 0.42) {
    issues.push({
      code: 'EXTREME_PROTEIN_RATIO',
      severity: 'warning',
      title: isEn ? 'Protein intake is excessively high' : 'Asupan protein terlalu ekstrem',
      message: isEn
        ? `Protein (${targets.proteinGrams}g · ${Math.round(proteinPct * 100)}% kcal) exceeds balanced physiological ranges.`
        : `Target protein (${targets.proteinGrams}g · ${Math.round(proteinPct * 100)}% kalori) melampaui rentang fisiologis seimbang.`,
    });
  }

  if (fatPct < 0.16 || fatPct > 0.40 || targets.fatGrams < 25) {
    issues.push({
      code: 'EXTREME_FAT_RATIO',
      severity: 'warning',
      title: isEn ? 'Fat ratio is outside safe hormonal range' : 'Rasio lemak di luar rentang aman',
      message: isEn
        ? `Fat (${targets.fatGrams}g · ${Math.round(fatPct * 100)}% kcal) should stay within a balanced hormonal range (~20–35%).`
        : `Lemak (${targets.fatGrams}g · ${Math.round(fatPct * 100)}% kalori) sebaiknya berada dalam rentang seimbang (~20–35%).`,
    });
  }

  return {
    isConsistent: issues.length === 0,
    computedCaloriesFromMacros,
    calorieMismatchKcal,
    issues,
  };
}

/**
 * Full Nutrition Safety Guard Auditor — Single Source of Truth consumed by Nutrition Engine,
 * Physical Goal Service, Program Engine, Win Rate Engine, Dashboard, Meal Tracker, Onboarding, and Profile Edit.
 */
export function evaluateNutritionSafetyGuard(params: {
  userOrAssessment?: Partial<UserProfile> | Partial<UserAssessment> | null;
  strategy?: MuscleGrowthStrategy;
  bmr?: number;
  tdee?: number;
  computedTargets?: MacronutrientTargets;
  lang?: string;
  referenceNowMs?: number;
}): NutritionSafetyGuardReport {
  const {
    userOrAssessment,
    strategy = 'body_recomposition',
    bmr = 1500,
    tdee = 2000,
    computedTargets,
    lang = 'id',
    referenceNowMs = Date.now(),
  } = params;
  const isEn = lang === 'en';
  const isUser = isProfileObject(userOrAssessment);
  const assessment = isUser ? userOrAssessment.assessment : (userOrAssessment as Partial<UserAssessment> | undefined);

  const inputCheck = validateNutritionInputs(userOrAssessment, lang);
  const bodyCompCheck = evaluateBodyCompositionValidity(
    userOrAssessment,
    inputCheck.weightKg,
    referenceNowMs,
    lang
  );
  const weightTrend = analyzeWeightHistory(userOrAssessment, inputCheck.weightKg);

  const age = inputCheck.age;
  const isUnder18 = age !== undefined && age < 18;
  const isUnderweight = inputCheck.bmiScreening === 'underweight';
  const isObese = inputCheck.bmiScreening === 'obese';

  const bounds = computeIndividualizedCalorieSafetyBounds({
    bmr,
    tdee,
    age,
    gender: inputCheck.gender,
    bmi: inputCheck.bmi,
    strategy,
  });

  const warnings: NutritionSafetyWarning[] = [...inputCheck.blockingIssues];
  let blockAiCuttingRecommendation = false;
  let blockAiCuttingReason: string | undefined;

  // Body composition warnings (missing / expired / inconsistent)
  if (bodyCompCheck.status === 'expired') {
    warnings.push({
      code: 'EXPIRED_BODY_COMP',
      severity: 'warning',
      title: isEn ? 'Body fat data has expired' : 'Data lemak tubuh sudah kedaluwarsa',
      message: bodyCompCheck.reason || (isEn ? 'Please re-measure body composition.' : 'Harap ukur ulang komposisi tubuh.'),
    });
  } else if (bodyCompCheck.status === 'inconsistent') {
    warnings.push({
      code: 'INCONSISTENT_BODY_COMP',
      severity: 'warning',
      title: isEn ? 'Body composition record does not match profile' : 'Data komposisi tubuh tidak konsisten dengan profil',
      message: bodyCompCheck.reason || (isEn ? 'Fallback to Mifflin-St Jeor is active until re-measured.' : 'Menggunakan formula Mifflin-St Jeor hingga komposisi tubuh diukur ulang.'),
    });
  }

  // Age < 18 safeguard
  if (isUnder18) {
    blockAiCuttingRecommendation = true;
    blockAiCuttingReason = isEn
      ? 'Users under 18 should prioritize healthy growth without aggressive cutting.'
      : 'Pengguna di bawah 18 tahun diprioritaskan untuk pertumbuhan sehat tanpa defisit cutting agresif.';
    warnings.push({
      code: 'UNDER_18_GROWTH_GUARD',
      severity: 'warning',
      title: isEn ? 'Under-18 Growth Safeguard Active' : 'Perlindungan Pertumbuhan Usia < 18 Tahun Aktif',
      message: isEn
        ? 'Aggressive caloric deficits and excessive surpluses are disabled to support growth. Consult a pediatrician or registered dietitian for individualized youth nutrition guidance.'
        : 'Defisit agresif dan surplus berlebihan dinonaktifkan untuk mendukung masa pertumbuhan. Konsultasikan dengan tenaga kesehatan atau ahli gizi untuk panduan gizi remaja.',
    });
  }

  // Underweight guard
  if (isUnderweight) {
    blockAiCuttingRecommendation = true;
    blockAiCuttingReason = isEn
      ? 'BMI indicates low body weight (<18.5); Cutting is not recommended.'
      : 'BMI menunjukkan berat badan rendah (<18,5); tujuan Cutting tidak direkomendasikan.';
    warnings.push({
      code: 'UNDERWEIGHT_GUARD',
      severity: strategy === 'cutting' ? 'critical' : 'warning',
      title: isEn ? 'Low Body Weight Safeguard' : 'Peringatan Berat Badan Rendah',
      message:
        strategy === 'cutting'
          ? isEn
            ? 'Your body weight/BMI is in a low range (<18.5). Calorie deficit has been neutralized to maintenance to protect your health; consider Lean Gain/Body Recomposition and consult a healthcare professional or dietitian.'
            : 'Berat badan/BMI Anda tergolong rendah (<18,5). Defisit kalori dinetralkan ke batas aman pemeliharaan; pertimbangkan target pemulihan massa tubuh dan konsultasikan dengan tenaga kesehatan atau ahli gizi.'
          : isEn
          ? 'Your BMI (<18.5) is in a low weight range (initial indicator only). Prioritize adequate nourishment and consult a healthcare professional or dietitian if needed.'
          : 'BMI Anda (<18,5) tergolong rendah (sebagai indikator awal). Utamakan kecukupan energi dan konsultasikan dengan tenaga kesehatan atau ahli gizi bila diperlukan.',
    });
  }

  // Obesity guard
  if (isObese) {
    warnings.push({
      code: 'OBESITY_GRADUAL_GUARD',
      severity: 'warning',
      title: isEn ? 'Gradual Nutrition Pace for High Body Weight' : 'Pengaturan Bertahap untuk Berat Badan Tinggi',
      message:
        strategy === 'bulking'
          ? isEn
            ? 'With higher BMI (>=30), large bulking surpluses are capped and protein is calibrated to adjusted clinical weight. Consider Body Recomposition or moderate guidance with a healthcare professional.'
            : 'Pada BMI tinggi (>=30), surplus bulking besar dibatasi agar tidak memicu kenaikan lemak berlebih dan protein disesuaikan dengan berat referensi klinis.'
          : isEn
          ? 'Extreme deficits are prevented; pace is kept gradual (<=20% below TDEE) with clinical reference-weight protein dosing. Consider consulting a healthcare professional or dietitian.'
          : 'Defisit ekstrem dicegah secara otomatis; laju penurunan dibatasi bertahap (<=20% di bawah TDEE) dengan dosis protein terkalibrasi. Konsultasikan dengan tenaga kesehatan atau ahli gizi untuk pendampingan optimal.',
    });
  }

  // Weight-gain goal vs Cutting contradiction & lean weight-loss context check
  const weightDelta =
    inputCheck.weightKg !== undefined && inputCheck.targetWeightKg !== undefined
      ? Number((inputCheck.targetWeightKg - inputCheck.weightKg).toFixed(1))
      : undefined;

  const targetBmi =
    inputCheck.targetWeightKg !== undefined && inputCheck.heightCm !== undefined
      ? inputCheck.targetWeightKg / Math.pow(inputCheck.heightCm / 100, 2)
      : undefined;

  const validBfPct = bodyCompCheck.status === 'valid' ? bodyCompCheck.bodyFatPercent : undefined;
  const isVeryLeanByValidBf =
    validBfPct !== undefined &&
    (inputCheck.gender === 'female'
      ? validBfPct < 21
      : inputCheck.gender === 'other'
      ? validBfPct < 17
      : validBfPct < 13);

  if (weightDelta !== undefined && weightDelta > 0.5) {
    if (!blockAiCuttingRecommendation) {
      // Whenever target weight is higher than current weight, AI must consider Bulk/Lean Gain and never auto-recommend Cutting
      blockAiCuttingRecommendation = true;
      blockAiCuttingReason = isEn
        ? 'Your target weight aims to gain weight (+' + weightDelta + ' kg), so Cutting is not auto-recommended.'
        : 'Target berat badan Anda bertujuan menaikkan berat (+' + weightDelta + ' kg), sehingga Cutting tidak direkomendasikan otomatis.';
    }
  } else if (!blockAiCuttingRecommendation && targetBmi !== undefined && targetBmi < 18.5) {
    blockAiCuttingRecommendation = true;
    blockAiCuttingReason = isEn
      ? `Target weight (${inputCheck.targetWeightKg} kg) would place BMI in the underweight range (<18.5); Cutting is not recommended.`
      : `Target berat badan (${inputCheck.targetWeightKg} kg) akan menempatkan BMI pada kategori kurang (<18,5); Cutting tidak direkomendasikan.`;
  } else if (!blockAiCuttingRecommendation && isVeryLeanByValidBf) {
    blockAiCuttingRecommendation = true;
    blockAiCuttingReason = isEn
      ? `Measured body fat (${validBfPct}%) is already very lean; further Cutting is not recommended.`
      : `Lemak tubuh terukur (${validBfPct}%) sudah sangat ramping; Cutting lanjutan tidak direkomendasikan.`;
  }

  if (weightDelta !== undefined && weightDelta > 0.5) {

    if (strategy === 'cutting') {
      warnings.push({
        code: 'GOAL_TARGET_CONTRADICTION',
        severity: 'warning',
        title: isEn ? 'Active Goal Conflicts with Target Weight' : 'Tujuan Aktif Bertentangan dengan Target Berat Badan',
        message: isEn
          ? `Your active goal is Cutting, while your target weight (${inputCheck.targetWeightKg} kg) is higher than your current weight (${inputCheck.weightKg} kg). Verify whether you want to adjust your target weight or Physical Goal.`
          : `Tujuan aktif Anda adalah Cutting, padahal target berat badan (${inputCheck.targetWeightKg} kg) lebih tinggi dari berat saat ini (${inputCheck.weightKg} kg). Pastikan pilihan tujuan atau target berat Anda sudah sesuai.`,
      });
    }
  } else if (weightDelta !== undefined && weightDelta < -1.5 && strategy === 'bulking') {
    warnings.push({
      code: 'GOAL_TARGET_CONTRADICTION',
      severity: 'warning',
      title: isEn ? 'Active Goal Conflicts with Target Weight' : 'Tujuan Aktif Bertentangan dengan Target Berat Badan',
      message: isEn
        ? `Your active goal is Bulking, while your target weight (${inputCheck.targetWeightKg} kg) is lower than your current weight (${inputCheck.weightKg} kg).`
        : `Tujuan aktif Anda adalah Bulking, padahal target berat badan (${inputCheck.targetWeightKg} kg) lebih rendah dari berat saat ini (${inputCheck.weightKg} kg).`,
    });
  }

  // Unrealistic / rapid target weight shift warning
  if (inputCheck.weightKg && inputCheck.targetWeightKg && inputCheck.heightCm && inputCheck.isValid) {
    const targetBmi = inputCheck.targetWeightKg / Math.pow(inputCheck.heightCm / 100, 2);
    const pctChange = Math.abs(inputCheck.targetWeightKg - inputCheck.weightKg) / inputCheck.weightKg;
    if (targetBmi >= 14.5 && targetBmi < 18.5) {
      warnings.push({
        code: 'UNREALISTIC_TARGET_WEIGHT',
        severity: 'warning',
        title: isEn ? 'Target Weight Approaches Underweight Range' : 'Target Berat Badan Mendekati Kategori Kurang',
        message: isEn
          ? `Reaching ${inputCheck.targetWeightKg} kg places BMI near ${targetBmi.toFixed(1)} (<18.5). Prioritize sustainable strength and consult a dietitian.`
          : `Mencapai ${inputCheck.targetWeightKg} kg menghasilkan perkiraan BMI ${targetBmi.toFixed(1)} (<18,5). Pertimbangkan target berat yang lebih realistis dan konsultasikan dengan ahli gizi.`,
      });
    } else if (pctChange > 0.25) {
      warnings.push({
        code: 'EXTREME_WEIGHT_DELTA_TARGET',
        severity: 'warning',
        title: isEn ? 'Large Target Weight Change Detected' : 'Perubahan Target Berat Badan Cukup Besar',
        message: isEn
          ? `Your target differs by ${(pctChange * 100).toFixed(0)}% from current weight. Break this into gradual 8–12 week milestones.`
          : `Selisih target berat badan Anda mencapai ${(pctChange * 100).toFixed(0)}% dari berat saat ini. Bagi target menjadi beberapa tahap bertahap tiap 8–12 minggu.`,
      });
    }
  }

  // Weight history rapid change check
  if (weightTrend.isRapidChange && weightTrend.deltaKg !== undefined) {
    warnings.push({
      code: 'RAPID_WEIGHT_CHANGE_HISTORY',
      severity: 'warning',
      title: isEn ? 'Rapid Recent Weight Change Detected' : 'Perubahan Berat Badan Terakhir Berlangsung Cepat',
      message: isEn
        ? `Recorded body composition history shows a ${weightTrend.deltaKg > 0 ? '+' : ''}${weightTrend.deltaKg} kg shift (~${weightTrend.weeklyRateKg} kg/week). Monitor recovery closely and avoid extreme calorie jumps.`
        : `Riwayat komposisi tubuh mencatat perubahan ${weightTrend.deltaKg > 0 ? '+' : ''}${weightTrend.deltaKg} kg (~${weightTrend.weeklyRateKg} kg/minggu). Pantau pemulihan dan hindari perubahan kalori ekstrem.`,
    });
  }

  // Macro-Calorie consistency verification (if targets already computed)
  let isMacroCalorieConsistent = true;
  let macroCalorieMismatchKcal: number | undefined;
  if (computedTargets) {
    const macroAudit = validateMacroCalorieConsistency({
      targets: computedTargets,
      weightKg: inputCheck.weightKg,
      heightCm: inputCheck.heightCm,
      age,
      gender: inputCheck.gender,
      bmr,
      tdee,
      strategy,
      lang,
    });
    isMacroCalorieConsistent = macroAudit.isConsistent;
    macroCalorieMismatchKcal = macroAudit.calorieMismatchKcal;
    warnings.push(...macroAudit.issues);
  }

  const hasInvalidBiometrics = inputCheck.blockingIssues.some(
    (b) => b.code.includes('INVALID_') || b.code.includes('MISSING_')
  );
  const hasPausedConflict = !inputCheck.isValid;
  const isCalculationPaused = hasPausedConflict || !isMacroCalorieConsistent;
  const isProvisional =
    !isCalculationPaused && (bodyCompCheck.status !== 'valid' || !assessment?.activityLevel);

  let dataStatus: NutritionSafetyDataStatus = 'valid';
  if (isCalculationPaused) {
    dataStatus =
      hasInvalidBiometrics || inputCheck.blockingIssues.some((b) => b.code.startsWith('INVALID_'))
        ? 'paused_invalid'
        : 'paused_inconsistent';
  } else if (isProvisional) {
    dataStatus = 'provisional';
  }

  const pauseReason = isCalculationPaused
    ? inputCheck.blockingIssues[0]?.message ||
      warnings.find((w) => w.severity === 'critical')?.message ||
      (isEn
        ? 'Automatic nutrition calculation is paused until your profile data is confirmed.'
        : 'Perhitungan nutrisi otomatis dihentikan sementara hingga data profil dikonfirmasi.')
    : undefined;

  const provisionalReasons: string[] = [];
  if (bodyCompCheck.status === 'missing') {
    provisionalReasons.push(isEn ? 'body fat % not measured yet' : 'persentase lemak tubuh belum diukur');
  } else if (bodyCompCheck.status === 'expired') {
    provisionalReasons.push(isEn ? 'body fat data expired (>90 days)' : 'data lemak tubuh kedaluwarsa (>90 hari)');
  } else if (bodyCompCheck.status === 'inconsistent') {
    provisionalReasons.push(isEn ? 'body composition inconsistent with current weight' : 'data komposisi tubuh tidak konsisten dengan berat terbaru');
  }
  if (!assessment?.activityLevel) {
    provisionalReasons.push(isEn ? 'daily activity level defaulted to lightly active' : 'aktivitas harian belum dipilih eksplisit');
  }

  const provisionalReason = isProvisional
    ? isEn
      ? `Provisional recommendation (${provisionalReasons.join('; ')}). Complete or update measurements for sharper accuracy.`
      : `Rekomendasi masih bersifat sementara (${provisionalReasons.join('; ')}). Lengkapi atau perbarui data agar kalkulasi lebih presisi.`
    : undefined;

  const requiresProfessionalGuidance =
    isUnder18 || isUnderweight || isObese || isCalculationPaused || Boolean(weightTrend.isRapidChange);

  const medicalDisclaimer = isEn
    ? 'StartSehat nutrition guidance is educational and not a medical diagnosis. Consult a qualified healthcare professional or registered dietitian for personalized clinical advice.'
    : 'Rekomendasi nutrisi StartSehat bersifat edukatif dan bukan diagnosis medis. Untuk kondisi khusus atau penilaian klinis, konsultasikan dengan tenaga kesehatan atau ahli gizi.';

  return {
    isCalculationPaused,
    isProvisional,
    dataStatus,
    pauseReason,
    provisionalReason,
    medicalDisclaimer,
    requiresProfessionalGuidance,
    bodyCompStatus: bodyCompCheck.status,
    bodyCompAgeDays: bodyCompCheck.ageDays,
    bodyCompReason: bodyCompCheck.reason,
    bmi: inputCheck.bmi,
    bmiScreening: inputCheck.bmiScreening,
    isUnder18,
    isUnderweight,
    isObese,
    isMacroCalorieConsistent,
    macroCalorieMismatchKcal,
    weightTrend,
    individualizedCalorieFloor: bounds.minSafeCalories,
    individualizedCalorieCeiling: bounds.maxSafeCalories,
    maxSafeDeficitKcal: bounds.maxSafeDeficitKcal,
    maxSafeSurplusKcal: bounds.maxSafeSurplusKcal,
    blockAiCuttingRecommendation,
    blockAiCuttingReason,
    neutralizeCaloricDeficit: bounds.neutralizeDeficit,
    warnings,
  };
}
