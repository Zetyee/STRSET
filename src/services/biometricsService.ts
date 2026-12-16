// -------------------------------------------------------------
// STARTSET Biometrics & Anthropometric Assessment Engine
// Responsible for:
// 1. Rigorous, medically sound BMI calculations and transparent interpretations
// 2. Strict separation of BMI from Body Fat Percentage
// 3. US Navy Body Fat Percentage estimation based on circumferences
// 4. Waist-to-Height Ratio (WHtR) cardiovascular screening
// 5. Pediatric age guard (<18 years cannot use adult categories directly)
// -------------------------------------------------------------

export interface BMIResult {
  bmi: number;
  category: string;
  badgeColor: string; // Tailwind color classes
  isAdult: boolean;
  isPediatric: boolean;
  isOverweightNotObese: boolean;
  description: string;
  limitationsNote: string;
}

export interface BodyFatResult {
  isValid: boolean;
  bodyFatPercent?: number;
  category?: string;
  categoryColor?: string;
  errorReason?: string;
  methodLabel: string;
  waistToHeightRatio: number;
  whtrCategory: string;
  whtrColor: string;
  explanation: string;
  limitationsNote: string;
}

export interface AnthropometricGuideItem {
  name: string;
  landmark: string;
  instruction: string;
  tips: string;
}

export const ANTHROPOMETRIC_GUIDELINES: Record<string, AnthropometricGuideItem> = {
  waist: {
    name: 'Lingkar Pinggang',
    landmark: 'Setinggi pusar (pria) atau bagian tersempit perut di atas panggul (wanita)',
    instruction:
      'Gunakan pita ukur fleksibel tanpa ditarik kencang. Berdiri tegak, rileks, hembuskan napas alami (jangan menahan atau mengempiskan perut).',
    tips: 'Pita ukur harus sejajar horizontal dengan lantai di sekeliling torso.',
  },
  neck: {
    name: 'Lingkar Leher',
    landmark: 'Tepat di bawah jakun / laring',
    instruction:
      'Lingkarkan pita tepat di bawah laring dengan posisi kepala tegak netral dan bahu rileks. Jangan mendongak atau menunduk.',
    tips: 'Pastikan pita tidak menekan jaringan lunak leher secara berlebihan.',
  },
  hip: {
    name: 'Lingkar Pinggul',
    landmark: 'Bagian terlebar dari bokong / panggul (wajib untuk wanita pada rumus US Navy)',
    instruction:
      'Berdiri dengan kedua tumit merapat. Lingkarkan pita pada tonjolan bokong paling maksimal secara horizontal.',
    tips: 'Pastikan pita sejajar rata dan tidak miring dari depan ke belakang.',
  },
};

export const ANTHROPOMETRIC_GUIDELINES_BILINGUAL: Record<'en' | 'id', Record<string, AnthropometricGuideItem>> = {
  en: {
    waist: {
      name: 'Waist Circumference',
      landmark: 'At navel level (men) or narrowest waist point above hips (women)',
      instruction:
        'Use a flexible measuring tape without pulling tight. Stand tall and relaxed, exhaling naturally (do not suck in or hold your breath).',
      tips: 'The measuring tape must stay horizontal to the floor all the way around the torso.',
    },
    neck: {
      name: 'Neck Circumference',
      landmark: 'Directly below the larynx / Adam’s apple',
      instruction:
        'Wrap the tape just below the larynx with head in a neutral upright position and shoulders relaxed. Do not tilt up or down.',
      tips: 'Ensure the tape does not excessively compress soft neck tissue.',
    },
    hip: {
      name: 'Hip Circumference',
      landmark: 'Widest point around buttocks / pelvis (required for women in US Navy formula)',
      instruction:
        'Stand with heels together. Wrap tape around the maximal protrusion of the glutes horizontally.',
      tips: 'Ensure tape is evenly level from front to back without drooping.',
    },
  },
  id: ANTHROPOMETRIC_GUIDELINES,
};

export function getAnthropometricGuideline(key: string, lang: 'en' | 'id' = 'en'): AnthropometricGuideItem {
  return ANTHROPOMETRIC_GUIDELINES_BILINGUAL[lang]?.[key] || ANTHROPOMETRIC_GUIDELINES[key] || {
    name: key,
    landmark: '',
    instruction: '',
    tips: '',
  };
}

/**
 * Calculates Body Mass Index (BMI) with clinical transparency.
 * BMI = weight (kg) / [height (m)]^2
 * Standard Adult Classification (WHO):
 * - < 18.5: Berat Kurang (Underweight)
 * - 18.5 – 24.9: Normal / Ideal
 * - 25.0 – 29.9: Kelebihan Berat Badan (Overweight) -> EXPLICITLY NOT OBESITAS
 * - 30.0 – 34.9: Obesitas Tingkat I
 * - 35.0 – 39.9: Obesitas Tingkat II
 * - >= 40.0: Obesitas Tingkat III
 */
import { StorageService } from './storageService';

export function calculateBMI(
  weightKg: number,
  heightCm: number,
  age?: number,
  preferredLang?: 'en' | 'id'
): BMIResult {
  const lang: 'en' | 'id' = preferredLang || (typeof window !== 'undefined' ? StorageService.getLanguagePreference() : 'en');
  const isEn = lang === 'en';

  if (!weightKg || !heightCm || heightCm <= 0 || weightKg <= 0) {
    return {
      bmi: 0,
      category: isEn ? 'Incomplete Data' : 'Data Belum Lengkap',
      badgeColor: 'bg-slate-100 dark:bg-[#152340] text-slate-700 dark:text-[#B0C0D8]',
      isAdult: true,
      isPediatric: false,
      isOverweightNotObese: false,
      description: isEn ? 'Enter height and weight to calculate BMI.' : 'Masukkan tinggi dan berat badan untuk melihat perhitungan BMI.',
      limitationsNote: '',
    };
  }

  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = parseFloat(rawBmi.toFixed(1));

  const isPediatric = Boolean(age !== undefined && age > 0 && age < 18);
  const isAdult = !isPediatric;

  // Pediatric check (<18 years old)
  if (isPediatric) {
    return {
      bmi,
      category: isEn ? 'Youth Screening (< 18 Yrs)' : 'Skrining Usia Muda (< 18 Thn)',
      badgeColor: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800',
      isAdult: false,
      isPediatric: true,
      isOverweightNotObese: false,
      description: isEn
        ? `Calculated BMI: ${bmi}. For ages under 18, adult categories cannot be applied directly.`
        : `Nilai BMI terhitung: ${bmi}. Untuk usia di bawah 18 tahun, kategori dewasa tidak dapat digunakan langsung.`,
      limitationsNote: isEn
        ? 'Child & adolescent weight interpretation requires CDC/WHO percentile curves based on specific age and sex, as body composition rapidly evolves during growth.'
        : 'Interpretasi berat badan anak & remaja memerlukan kurva persentil CDC/WHO berdasarkan usia dan jenis kelamin spesifik, karena komposisi tubuh berubah pesat selama masa pertumbuhan.',
    };
  }

  // Adult WHO Standard Classification
  let category = isEn ? 'Normal / Ideal Weight' : 'Normal / Ideal';
  let badgeColor = 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
  let isOverweightNotObese = false;
  let description = isEn
    ? 'Weight-to-height ratio falls within the healthy reference range for the general population.'
    : 'Rasio berat terhadap tinggi badan berada dalam rentang ideal populasi umum.';

  if (bmi < 18.5) {
    category = isEn ? 'Underweight' : 'Berat Kurang (Underweight)';
    badgeColor = 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
    description = isEn
      ? 'Body weight is below average reference range. Consider nutritional surplus and resistance training to build muscle mass.'
      : 'Berat badan di bawah rentang acuan rata-rata. Pertimbangkan nutrisi surplus dan latihan beban untuk membangun massa otot.';
  } else if (bmi >= 18.5 && bmi <= 24.9) {
    category = isEn ? 'Normal / Ideal Weight' : 'Berat Normal / Ideal';
    badgeColor = 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
    description = isEn
      ? 'Height and weight proportions fall within a balanced, healthy range.'
      : 'Proporsi tinggi dan berat badan berada dalam kategori seimbang.';
  } else if (bmi >= 25.0 && bmi <= 29.9) {
    // CRITICAL: 25.0 - 29.9 is OVERWEIGHT, NOT OBESE!
    category = isEn ? 'Overweight' : 'Kelebihan Berat Badan (Overweight)';
    badgeColor = 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
    isOverweightNotObese = true;
    description = isEn
      ? 'Overweight category, NOT Obesity. BMI does not differentiate muscle mass from fat; strength athletes and regular gym-goers frequently fall into this bracket due to dense muscle tissue.'
      : 'Kategori Kelebihan Berat Badan (Overweight), BUKAN Obesitas. BMI tidak membedakan massa otot dari lemak; atlet atau orang yang rutin latihan beban sering berada di rentang ini karena massa otot yang padat.';
  } else if (bmi >= 30.0 && bmi <= 34.9) {
    category = isEn ? 'Obesity Class I' : 'Obesitas Tingkat I';
    badgeColor = 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900';
    description = isEn
      ? 'Elevated body mass index. Supplementing with waist circumference and body fat estimation is recommended to evaluate actual adipose distribution.'
      : 'Indeks massa tubuh tinggi. Disarankan melengkapi dengan pengukuran lingkar pinggang dan estimasi body fat untuk melihat distribusi jaringan lemak aktual.';
  } else if (bmi >= 35.0 && bmi <= 39.9) {
    category = isEn ? 'Obesity Class II' : 'Obesitas Tingkat II';
    badgeColor = 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800';
    description = isEn
      ? 'Significant body mass indicator. Consultation with a healthcare provider is encouraged for holistic evaluation.'
      : 'Indikator skrining menunjukkan massa tubuh signifikan. Konsultasi tenaga kesehatan dianjurkan untuk evaluasi holistik.';
  } else {
    category = isEn ? 'Obesity Class III (Severe)' : 'Obesitas Tingkat III (Ekstrem)';
    badgeColor = 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800';
    description = isEn
      ? 'Very high body mass index. Prioritize low-impact physical activity programs and professional medical evaluation.'
      : 'Indeks massa tubuh sangat tinggi. Prioritaskan program aktivitas fisik low-impact dan evaluasi medis profesional.';
  }

  const limitationsNote = isEn
    ? 'IMPORTANT: BMI is a general ratio indicator of weight and height, NOT a direct measurement of body fat percentage. An individual with high muscle mass can have BMI > 25 without excess body fat. Conversely, a normal-weight individual can carry high visceral fat if sedentary.'
    : 'PENTING: BMI adalah indikator rasio berat dan tinggi badan secara umum, BUKAN pengukuran persentase lemak tubuh. Seseorang dengan massa otot tinggi (bodybuilder/atlet kekuatan) dapat memiliki BMI > 25 tanpa kelebihan lemak. Sebaliknya, seseorang dengan berat normal dapat memiliki lemak visceral tinggi jika kurang aktif.';

  return {
    bmi,
    category,
    badgeColor,
    isAdult: true,
    isPediatric: false,
    isOverweightNotObese,
    description,
    limitationsNote,
  };
}

/**
 * Calculates Estimated Body Fat Percentage using the US Navy Circumference Method.
 * Men Formula:
 * BF% = 495 / [1.0324 - 0.19077 * log10(waist - neck) + 0.15456 * log10(height)] - 450
 *
 * Women Formula:
 * BF% = 495 / [1.29579 - 0.35004 * log10(waist + hip - neck) + 0.22100 * log10(height)] - 450
 *
 * All circumferences and height in centimeters.
 */
export function calculateUSNavyBodyFat(params: {
  gender?: 'male' | 'female' | 'other';
  heightCm?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  age?: number;
  preferredLang?: 'en' | 'id';
}): BodyFatResult {
  const { gender = 'male', heightCm, waistCm, neckCm, hipCm } = params;
  const isEn = (params.preferredLang || StorageService.getLanguagePreference()) === 'en';

  // Calculate Waist-to-Height Ratio (WHtR) if height and waist exist
  let waistToHeightRatio = 0;
  let whtrCategory = isEn ? 'Not measured' : 'Belum diukur';
  let whtrColor = 'text-slate-500';

  if (waistCm && heightCm && heightCm > 0) {
    waistToHeightRatio = parseFloat((waistCm / heightCm).toFixed(2));
    if (waistToHeightRatio < 0.4) {
      whtrCategory = isEn ? 'Very Slim (< 0.40)' : 'Sangat Ramping (< 0.40)';
      whtrColor = 'text-sky-600 dark:text-sky-400';
    } else if (waistToHeightRatio >= 0.4 && waistToHeightRatio <= 0.49) {
      whtrCategory = isEn ? 'Ideal / Healthy (0.40 – 0.49)' : 'Ideal / Sehat (0.40 – 0.49)';
      whtrColor = 'text-emerald-600 dark:text-emerald-400';
    } else if (waistToHeightRatio >= 0.5 && waistToHeightRatio <= 0.59) {
      whtrCategory = isEn ? 'Cardiometabolic Attention Needed (0.50 – 0.59)' : 'Perlu Perhatian Kardiometabolik (0.50 – 0.59)';
      whtrColor = 'text-amber-600 dark:text-amber-400';
    } else {
      whtrCategory = isEn ? 'High Risk (≥ 0.60)' : 'Risiko Tinggi (≥ 0.60)';
      whtrColor = 'text-rose-600 dark:text-rose-400';
    }
  }

  // Check required inputs for US Navy
  if (!heightCm || !waistCm || !neckCm) {
    return {
      isValid: false,
      errorReason: isEn ? 'Height, Waist, and Neck circumference data required.' : 'Diperlukan data Tinggi Badan, Lingkar Pinggang, dan Lingkar Leher.',
      methodLabel: isEn ? 'US Navy Circumference Method' : 'US Navy Circumference Method',
      waistToHeightRatio,
      whtrCategory,
      whtrColor,
      explanation: isEn ? 'Body fat estimation cannot be calculated yet because body circumference data has not been provided.' : 'Estimasi body fat belum dapat dihitung karena data pengukuran lingkar tubuh belum diisi.',
      limitationsNote: isEn
        ? 'US Navy circumference method estimates body fat without expensive clinical equipment, but relies on accurate circumference measurements.'
        : 'Metode lingkar US Navy memberikan estimasi lemak tubuh tanpa alat laboratorium mahal, namun membutuhkan input lingkar tubuh yang akurat.',
    };
  }

  // Realistic bounds validation
  if (heightCm < 100 || heightCm > 250) {
    return {
      isValid: false,
      errorReason: isEn ? 'Height outside valid physiological range (100–250 cm).' : 'Tinggi badan di luar rentang valid (100–250 cm).',
      methodLabel: 'US Navy Circumference Method',
      waistToHeightRatio,
      whtrCategory,
      whtrColor,
      explanation: isEn ? 'Please double check your height value.' : 'Periksa kembali nilai tinggi badan.',
      limitationsNote: '',
    };
  }

  if (neckCm < 20 || neckCm > 75) {
    return {
      isValid: false,
      errorReason: isEn ? 'Neck circumference outside realistic range (20–75 cm).' : 'Lingkar leher di luar rentang fisiologis wajar (20–75 cm).',
      methodLabel: 'US Navy Circumference Method',
      waistToHeightRatio,
      whtrCategory,
      whtrColor,
      explanation: isEn ? 'Please verify your neck circumference measurement.' : 'Periksa kembali pengukuran lingkar leher.',
      limitationsNote: '',
    };
  }

  if (waistCm < 45 || waistCm > 220) {
    return {
      isValid: false,
      errorReason: isEn ? 'Waist circumference outside realistic range (45–220 cm).' : 'Lingkar pinggang di luar rentang wajar (45–220 cm).',
      methodLabel: 'US Navy Circumference Method',
      waistToHeightRatio,
      whtrCategory,
      whtrColor,
      explanation: isEn ? 'Please verify your waist circumference measurement.' : 'Periksa kembali pengukuran lingkar pinggang.',
      limitationsNote: '',
    };
  }

  const isFemaleFormula = gender === 'female';

  if (isFemaleFormula) {
    if (!hipCm) {
      return {
        isValid: false,
        errorReason: isEn ? 'Hip circumference is required for female US Navy formula.' : 'Lingkar pinggul (hip) wajib diisi untuk rumus estimasi wanita (US Navy).',
        methodLabel: isEn ? 'US Navy Circumference Method (Women)' : 'US Navy Circumference Method (Wanita)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn ? 'For women, hip/gluteal fat distribution is a mandatory component in the US Navy formula.' : 'Untuk wanita, distribusi lemak panggul/bokong menjadi komponen penting dalam rumus US Navy.',
        limitationsNote: isEn ? 'Measure hip circumference at the widest protrusion of the gluteal muscles.' : 'Ukur lingkar pinggul pada tonjolan panggul/bokong paling maksimal.',
      };
    }

    if (hipCm < 50 || hipCm > 220) {
      return {
        isValid: false,
        errorReason: isEn ? 'Hip circumference outside realistic range (50–220 cm).' : 'Lingkar pinggul di luar rentang wajar (50–220 cm).',
        methodLabel: isEn ? 'US Navy Circumference Method (Women)' : 'US Navy Circumference Method (Wanita)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn ? 'Please verify your hip circumference measurement.' : 'Periksa kembali pengukuran lingkar pinggul.',
        limitationsNote: '',
      };
    }

    // Mathematical sanity: waist + hip must be > neck
    const diff = waistCm + hipCm - neckCm;
    if (diff <= 0) {
      return {
        isValid: false,
        errorReason: isEn ? 'Sum of waist + hip circumference must be greater than neck circumference.' : 'Jumlah lingkar pinggang + pinggul harus lebih besar dari lingkar leher.',
        methodLabel: isEn ? 'US Navy Circumference Method (Women)' : 'US Navy Circumference Method (Wanita)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn ? 'Measurements do not satisfy logarithmic criteria for the formula.' : 'Nilai pengukuran tidak memenuhi syarat logaritmik rumus fisiologis.',
        limitationsNote: '',
      };
    }

    try {
      const denominator =
        1.29579 -
        0.35004 * Math.log10(diff) +
        0.221 * Math.log10(heightCm);
      const rawBf = 495 / denominator - 450;
      const bfPercent = parseFloat(Math.max(4, Math.min(65, rawBf)).toFixed(1));

      let category = isEn ? 'Healthy Standard' : 'Standar Sehat';
      let categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      if (bfPercent < 14) {
        category = isEn ? 'Essential Fat (< 14%)' : 'Lemak Esensial (< 14%)';
        categoryColor = 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800';
      } else if (bfPercent <= 20.9) {
        category = isEn ? 'Athletic (14% – 20%)' : 'Kategori Atletis (14% – 20%)';
        categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      } else if (bfPercent <= 24.9) {
        category = isEn ? 'Fitness (21% – 24%)' : 'Kebugaran Prima (21% – 24%)';
        categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      } else if (bfPercent <= 31.9) {
        category = isEn ? 'Healthy Average (25% – 31%)' : 'Rata-rata Sehat (25% – 31%)';
        categoryColor = 'text-[#315B96] dark:text-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] border-[#E4E8EF] dark:border-[#3B82F6]/35';
      } else {
        category = isEn ? 'Elevated (≥ 32%)' : 'Tinggi (≥ 32%)';
        categoryColor = 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
      }

      return {
        isValid: true,
        bodyFatPercent: bfPercent,
        category,
        categoryColor,
        methodLabel: isEn ? 'US Navy Estimate (Women)' : 'Estimasi US Navy (Wanita)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn
          ? `Estimated body fat percentage: ${bfPercent}%. Calculated from waist (${waistCm} cm), hip (${hipCm} cm), neck (${neckCm} cm), and height (${heightCm} cm).`
          : `Estimasi persentase lemak tubuh terhitung: ${bfPercent}%. Nilai ini dihitung berdasarkan antropometri lingkar pinggang (${waistCm} cm), pinggul (${hipCm} cm), leher (${neckCm} cm), dan tinggi badan (${heightCm} cm).`,
        limitationsNote: isEn
          ? 'LIMITATION: Anthropometric tape screening estimation, not a definitive clinical measurement like DEXA or Hydrostatic Weighing. Results may vary with fluid retention, hormonal cycles, or unique pelvic bone structures.'
          : 'KETERBATASAN: Ini adalah estimasi skrining berbasis antropometri pita ukur, bukan pengukuran klinis definitif seperti DEXA Scan atau Hydrostatic Weighing. Hasil dapat bervariasi pada kondisi retensi cairan, fase siklus hormonal, atau proporsi tulang pelvis tertentu.',
      };
    } catch (e) {
      return {
        isValid: false,
        errorReason: isEn ? 'Calculation failed with provided inputs.' : 'Perhitungan matematis gagal pada nilai input yang diberikan.',
        methodLabel: isEn ? 'US Navy Circumference Method (Women)' : 'US Navy Circumference Method (Wanita)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn ? 'Please check circumference measurement inputs.' : 'Periksa kembali nilai pengukuran lingkar tubuh.',
        limitationsNote: '',
      };
    }
  } else {
    // Male or Neutral Formula
    const diff = waistCm - neckCm;
    if (diff <= 0) {
      return {
        isValid: false,
        errorReason: isEn ? 'Waist circumference must exceed neck circumference for US Navy formula.' : 'Lingkar pinggang harus lebih besar dari lingkar leher untuk perhitungan US Navy.',
        methodLabel: isEn ? 'US Navy Circumference Method (Men)' : 'US Navy Circumference Method (Pria)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn
          ? 'In typical male anatomy, waist circumference exceeds neck circumference. Please verify measurements in cm.'
          : 'Pada anatomi normal pria, lingkar pinggang selalu melampaui lingkar leher. Pastikan satuan cm sudah benar.',
        limitationsNote: '',
      };
    }

    try {
      const denominator =
        1.0324 -
        0.19077 * Math.log10(diff) +
        0.15456 * Math.log10(heightCm);
      const rawBf = 495 / denominator - 450;
      const bfPercent = parseFloat(Math.max(3, Math.min(60, rawBf)).toFixed(1));

      let category = isEn ? 'Healthy Standard' : 'Standar Sehat';
      let categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      if (bfPercent < 6) {
        category = isEn ? 'Essential Fat (< 6%)' : 'Lemak Esensial (< 6%)';
        categoryColor = 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800';
      } else if (bfPercent <= 13.9) {
        category = isEn ? 'Athletic (6% – 13%)' : 'Kategori Atletis (6% – 13%)';
        categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      } else if (bfPercent <= 17.9) {
        category = isEn ? 'Fitness (14% – 17%)' : 'Kebugaran Prima (14% – 17%)';
        categoryColor = 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800';
      } else if (bfPercent <= 24.9) {
        category = isEn ? 'Healthy Average (18% – 24%)' : 'Rata-rata Sehat (18% – 24%)';
        categoryColor = 'text-[#315B96] dark:text-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] border-[#E4E8EF] dark:border-[#3B82F6]/35';
      } else {
        category = isEn ? 'Elevated (≥ 25%)' : 'Tinggi (≥ 25%)';
        categoryColor = 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800';
      }

      return {
        isValid: true,
        bodyFatPercent: bfPercent,
        category,
        categoryColor,
        methodLabel: isEn ? 'US Navy Estimate (Men)' : 'Estimasi US Navy (Pria)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn
          ? `Estimated body fat percentage: ${bfPercent}%. Calculated from waist (${waistCm} cm), neck (${neckCm} cm), and height (${heightCm} cm).`
          : `Estimasi persentase lemak tubuh terhitung: ${bfPercent}%. Nilai ini dihitung berdasarkan antropometri lingkar pinggang (${waistCm} cm), leher (${neckCm} cm), dan tinggi badan (${heightCm} cm).`,
        limitationsNote: isEn
          ? 'LIMITATION: US Navy circumference estimation formula, not a medical diagnosis or definitive DEXA scan. Individuals with very dense neck/trapezius musculature may show slight deviation.'
          : 'KETERBATASAN: Ini adalah estimasi berbasis rumus lingkar US Navy, bukan diagnosis medis atau pengukuran definitif DEXA scan. Individu dengan massa otot punggung/leher sangat tebal dapat memiliki deviasi kecil.',
      };
    } catch (e) {
      return {
        isValid: false,
        errorReason: isEn ? 'Calculation failed with provided inputs.' : 'Perhitungan matematis gagal pada nilai input yang diberikan.',
        methodLabel: isEn ? 'US Navy Circumference Method (Men)' : 'US Navy Circumference Method (Pria)',
        waistToHeightRatio,
        whtrCategory,
        whtrColor,
        explanation: isEn ? 'Please check circumference measurement inputs.' : 'Periksa kembali nilai pengukuran lingkar tubuh.',
        limitationsNote: '',
      };
    }
  }
}
