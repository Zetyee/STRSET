import {
  BodyCompMethodId,
  SkinfoldProtocol,
  BodyCircumferences,
  SkinfoldMeasurements,
  ExternalBiaRecord,
  BodyCompositionMetrics,
  BodyCompositionEntry,
} from '../types/bodyComposition';
import { FitnessGoal } from '../types';

/**
 * Validasi Rentang Input Fisiologis
 */
export const VALIDATION_LIMITS = {
  age: { min: 10, max: 99 },
  heightCm: { min: 100, max: 240 },
  weightKg: { min: 30, max: 250 },
  waistCm: { min: 45, max: 220 },
  neckCm: { min: 24, max: 65 },
  hipCm: { min: 55, max: 220 },
  chestCm: { min: 55, max: 220 },
  armCm: { min: 15, max: 65 },
  thighCm: { min: 25, max: 110 },
  calfCm: { min: 18, max: 70 },
  shoulderCm: { min: 60, max: 200 },
  skinfoldMm: { min: 2, max: 65 },
};

/**
 * Menghitung Indeks Massa Tubuh (BMI)
 * Rumus: Berat (kg) / (Tinggi (m) ^ 2)
 */
export function calculateBMI(
  weightKg: number,
  heightCm: number,
  age: number,
  isResistanceTrained: boolean = false
): {
  bmi: number;
  category: string;
  note?: string;
  isAdolescent: boolean;
} {
  if (weightKg <= 0 || heightCm <= 0) {
    return { bmi: 0, category: 'Data tidak valid', isAdolescent: age < 18 };
  }

  const heightM = heightCm / 100;
  const bmi = parseFloat((weightKg / (heightM * heightM)).toFixed(1));
  const isAdolescent = age < 18;

  if (isAdolescent) {
    return {
      bmi,
      category: 'Masa Pertumbuhan (Remaja)',
      note: 'Untuk usia di bawah 18 tahun, klasifikasi BMI dewasa tidak valid secara klinis. Evaluasi pertumbuhan remaja sebaiknya menggunakan persentil kurva pertumbuhan CDC/WHO.',
      isAdolescent: true,
    };
  }

  let category = 'Ideal / Normal';
  if (bmi < 18.5) {
    category = 'Berat Kurang (Underweight)';
  } else if (bmi >= 18.5 && bmi <= 24.9) {
    category = 'Berat Normal / Ideal';
  } else if (bmi >= 25.0 && bmi <= 29.9) {
    category = isResistanceTrained
      ? 'Kategori 25+ (Massa Bebas Lemak Tinggi)'
      : 'Kelebihan Berat Badan (Overweight)';
  } else {
    category = isResistanceTrained
      ? 'Kategori 30+ (Perlu Evaluasi Komposisi Tubuh)'
      : 'Obesitas';
  }

  const note = isResistanceTrained
    ? 'BMI adalah rasio berat terhadap tinggi kuadrat, bukan pengukur langsung lemak tubuh. Individu yang rutin latihan beban dapat memiliki BMI tinggi karena massa otot tanpa kelebihan lemak tubuh.'
    : undefined;

  return { bmi, category, note, isAdolescent: false };
}

/**
 * Menghitung Rasio Pinggang terhadap Tinggi Badan (Waist-to-Height Ratio - WHtR)
 * Referensi: Ashwell & Gibson (2016)
 */
export function calculateWHtR(waistCm?: number, heightCm?: number): {
  ratio?: number;
  category?: string;
} {
  if (!waistCm || !heightCm || waistCm <= 0 || heightCm <= 0) {
    return {};
  }

  const ratio = parseFloat((waistCm / heightCm).toFixed(2));
  let category = 'Rasio Sehat / Optimal';

  if (ratio < 0.4) {
    category = 'Sangat Ramping (< 0.40)';
  } else if (ratio >= 0.4 && ratio < 0.5) {
    category = 'Rasio Sehat / Optimal (0.40 - 0.49)';
  } else if (ratio >= 0.5 && ratio < 0.6) {
    category = 'Peningkatan Adipositas Sentral (0.50 - 0.59)';
  } else {
    category = 'Waspada Adipositas Sentral Tinggi (>= 0.60)';
  }

  return { ratio, category };
}

/**
 * METODE 1: Rumus U.S. Navy Anthropometric (Circumference-based)
 * Referensi: Hodgdon, J.A. & Beckett, M.B. (1984). Naval Health Research Center Report 84-29 / 84-11.
 * Siri, W.E. (1961) Density equation.
 */
export function calculateUSNavyBodyFat(params: {
  gender: 'male' | 'female';
  age: number;
  heightCm: number;
  waistCm: number;
  neckCm: number;
  hipCm?: number;
}): {
  bodyFatPercent?: number;
  error?: string;
  limitations: string[];
  reference: string;
  formulaDetails: string;
} {
  const { gender, age, heightCm, waistCm, neckCm, hipCm } = params;
  const limitations: string[] = [
    'Akurasi metode lingkar tubuh dipengaruhi oleh ketegangan pita ukur, lokasi anatomi yang presisi, dan retensi air.',
    'Persamaan divalidasi pada populasi militer dewasa (18–60 tahun); pada remaja merupakan perkiraan kasar.',
  ];

  if (age < 18) {
    limitations.push('Pengguna berusia < 18 tahun: proporsi tubuh remaja masih berkembang, interpretasi sebagai estimasi kasar.');
  }

  // Catatan Metrologi: Koefisien asli Hodgdon & Beckett (1984) diturunkan dalam satuan inci.
  // Konversi cm ke inci dilakukan secara presisi (/ 2.54) agar transformasi log10 valid.
  const heightIn = heightCm / 2.54;
  const waistIn = waistCm / 2.54;
  const neckIn = neckCm / 2.54;

  if (gender === 'male') {
    if (waistCm <= neckCm) {
      return {
        error: 'Lingkar pinggang harus lebih besar dari lingkar leher untuk menghitung rumus US Navy.',
        limitations,
        reference: 'Hodgdon & Beckett (1984), US Navy Formula for Men',
        formulaDetails: '%BF = 86.010 × log10(waist - neck) - 70.041 × log10(height) + 36.76 (inci)',
      };
    }

    if (waistCm - neckCm < 2.5) {
      return {
        error: `Selisih lingkar pinggang dan leher (${(waistCm - neckCm).toFixed(1)} cm) tidak lazim secara anatomis. Mohon periksa kembali posisi pita ukur pada pusar dan bawah jakun.`,
        limitations,
        reference: 'Hodgdon & Beckett (1984), US Navy Formula for Men',
        formulaDetails: 'Selisih minimal wajar anatomi: waist - neck >= 2.5 cm',
      };
    }

    const diffIn = waistIn - neckIn;
    const bf = 86.010 * Math.log10(diffIn) - 70.041 * Math.log10(heightIn) + 36.76;
    if (bf < 3 || bf > 55) {
      limitations.push('Perhatian: Nilai estimasi % lemak tubuh (' + bf.toFixed(1) + '%) berada di batas ekstrem fisiologis. Mohon periksa kembali kerapatan pita ukur dan konsistensi data.');
    }
    const clampedBf = Math.min(55, Math.max(3, parseFloat(bf.toFixed(1))));

    return {
      bodyFatPercent: clampedBf,
      limitations,
      reference: 'Hodgdon, J.A. & Beckett, M.B. (1984) - U.S. Navy Circumference Method',
      formulaDetails: `Pria: 86.010 × log10(${diffIn.toFixed(2)} in) - 70.041 × log10(${heightIn.toFixed(2)} in) + 36.76`,
    };
  } else {
    // Wanita
    if (!hipCm || hipCm <= 0) {
      return {
        error: 'Lingkar pinggul (hip) wajib diisi untuk perhitungan US Navy pada wanita.',
        limitations,
        reference: 'Hodgdon & Beckett (1984), US Navy Formula for Women',
        formulaDetails: '%BF = 163.205 × log10(waist + hip - neck) - 97.684 × log10(height) - 78.387 (inci)',
      };
    }

    const hipIn = hipCm / 2.54;
    const sumDiffIn = waistIn + hipIn - neckIn;
    if (sumDiffIn <= 0) {
      return {
        error: 'Nilai (pinggang + pinggul - leher) harus lebih besar dari 0.',
        limitations,
        reference: 'Hodgdon & Beckett (1984), US Navy Formula for Women',
        formulaDetails: '%BF = 163.205 × log10(waist + hip - neck) - 97.684 × log10(height) - 78.387 (inci)',
      };
    }

    const bf = 163.205 * Math.log10(sumDiffIn) - 97.684 * Math.log10(heightIn) - 78.387;
    if (bf < 8 || bf > 60) {
      limitations.push('Perhatian: Nilai estimasi % lemak tubuh (' + bf.toFixed(1) + '%) berada di batas ekstrem fisiologis. Mohon periksa kembali kerapatan pita ukur pada pinggul dan pinggang.');
    }
    const clampedBf = Math.min(60, Math.max(8, parseFloat(bf.toFixed(1))));

    return {
      bodyFatPercent: clampedBf,
      limitations,
      reference: 'Hodgdon, J.A. & Beckett, M.B. (1984) - U.S. Navy Circumference Method',
      formulaDetails: `Wanita: 163.205 × log10(${sumDiffIn.toFixed(2)} in) - 97.684 × log10(${heightIn.toFixed(2)} in) - 78.387`,
    };
  }
}

/**
 * METODE 2: Skinfold Caliper (Jackson & Pollock 3-Site & 7-Site Protocols)
 * Referensi:
 * - Jackson, A.S. & Pollock, M.L. (1978). Generalized equations for predicting body density of men. British Journal of Nutrition.
 * - Jackson, A.S., Pollock, M.L. & Ward, A. (1980). Generalized equations for predicting body density of women. Medicine & Science in Sports & Exercise.
 * - Siri, W.E. (1961). Body composition from fluid spaces and density.
 */
export function calculateSkinfoldBodyFat(params: {
  protocol: SkinfoldProtocol;
  gender: 'male' | 'female';
  age: number;
  skinfolds: SkinfoldMeasurements;
}): {
  bodyFatPercent?: number;
  bodyDensity?: number;
  error?: string;
  limitations: string[];
  reference: string;
  formulaDetails: string;
} {
  const { protocol, gender, age, skinfolds } = params;
  const limitations: string[] = [
    'Pengukuran caliper menuntut teknik jepitan lipatan kulit yang konsisten dengan tekanan caliper standar.',
    'Lipatan kulit mengukur ketebalan lemak subkutan dalam satuan milimeter (mm), bukan lingkar sentimeter.',
    'Divalidasi pada populasi dewasa 18–61 tahun.',
  ];

  if (protocol === 'jackson_pollock_3') {
    if (gender === 'male') {
      const { chestMm, abdomenMm, thighMm } = skinfolds;
      if (chestMm === undefined || abdomenMm === undefined || thighMm === undefined) {
        return {
          error: 'Protokol Jackson & Pollock 3-Titik Pria membutuhkan ketebalan lipatan Dada, Perut, dan Paha (dalam mm).',
          limitations,
          reference: 'Jackson & Pollock (1978) 3-Site Men',
          formulaDetails: 'Titik wajib: Dada, Perut, Paha anterior (mm)',
        };
      }

      const s3 = chestMm + abdomenMm + thighMm;
      // Body Density (Men 3-Site) = 1.10938 - (0.0008267 * s3) + (0.0000016 * s3^2) - (0.0002574 * age)
      const bd = 1.10938 - 0.0008267 * s3 + 0.0000016 * Math.pow(s3, 2) - 0.0002574 * age;
      // Siri Equation: %BF = (495 / BD) - 450
      const bf = 495 / bd - 450;
      const clampedBf = Math.min(55, Math.max(3, parseFloat(bf.toFixed(1))));

      return {
        bodyFatPercent: clampedBf,
        bodyDensity: parseFloat(bd.toFixed(5)),
        limitations,
        reference: 'Jackson & Pollock (1978) 3-Site Protocol & Siri (1961)',
        formulaDetails: `Pria: BD = 1.10938 - (0.0008267 × ${s3}) + (0.0000016 × ${s3}²) - (0.0002574 × ${age}) = ${bd.toFixed(4)}. %BF = (495/BD) - 450`,
      };
    } else {
      // Wanita 3-Site: Triceps, Suprailiac, Thigh
      const { tricepsMm, suprailiacMm, thighMm } = skinfolds;
      if (tricepsMm === undefined || suprailiacMm === undefined || thighMm === undefined) {
        return {
          error: 'Protokol Jackson & Pollock 3-Titik Wanita membutuhkan ketebalan lipatan Trisep, Suprailiaka, dan Paha (dalam mm).',
          limitations,
          reference: 'Jackson, Pollock & Ward (1980) 3-Site Women',
          formulaDetails: 'Titik wajib: Trisep, Suprailiaka, Paha anterior (mm)',
        };
      }

      const s3 = tricepsMm + suprailiacMm + thighMm;
      // Body Density (Women 3-Site) = 1.0994921 - (0.0009929 * s3) + (0.0000023 * s3^2) - (0.0001392 * age)
      const bd = 1.0994921 - 0.0009929 * s3 + 0.0000023 * Math.pow(s3, 2) - 0.0001392 * age;
      const bf = 495 / bd - 450;
      const clampedBf = Math.min(60, Math.max(8, parseFloat(bf.toFixed(1))));

      return {
        bodyFatPercent: clampedBf,
        bodyDensity: parseFloat(bd.toFixed(5)),
        limitations,
        reference: 'Jackson, Pollock & Ward (1980) 3-Site Protocol & Siri (1961)',
        formulaDetails: `Wanita: BD = 1.0994921 - (0.0009929 × ${s3}) + (0.0000023 × ${s3}²) - (0.0001392 × ${age}) = ${bd.toFixed(4)}. %BF = (495/BD) - 450`,
      };
    }
  } else {
    // 7-Site Protocol
    const {
      chestMm,
      midaxillaryMm,
      tricepsMm,
      subscapularMm,
      abdomenMm,
      suprailiacMm,
      thighMm,
    } = skinfolds;

    if (
      chestMm === undefined ||
      midaxillaryMm === undefined ||
      tricepsMm === undefined ||
      subscapularMm === undefined ||
      abdomenMm === undefined ||
      suprailiacMm === undefined ||
      thighMm === undefined
    ) {
      return {
        error: 'Protokol 7-Titik membutuhkan 7 titik lengkap: Dada, Midaksila, Trisep, Subskapula, Perut, Suprailiaka, dan Paha.',
        limitations,
        reference: 'Jackson & Pollock (1978/1980) 7-Site Protocol',
        formulaDetails: '7 titik: Dada, Midaksila, Trisep, Subskapula, Perut, Suprailiaka, Paha (mm)',
      };
    }

    const s7 =
      chestMm +
      midaxillaryMm +
      tricepsMm +
      subscapularMm +
      abdomenMm +
      suprailiacMm +
      thighMm;

    let bd = 0;
    if (gender === 'male') {
      // BD Men 7-Site = 1.112 - (0.00043499 * s7) + (0.00000055 * s7^2) - (0.00028826 * age)
      bd = 1.112 - 0.00043499 * s7 + 0.00000055 * Math.pow(s7, 2) - 0.00028826 * age;
    } else {
      // BD Women 7-Site = 1.0970 - (0.00046971 * s7) + (0.00000056 * s7^2) - (0.00012828 * age)
      bd = 1.097 - 0.00046971 * s7 + 0.00000056 * Math.pow(s7, 2) - 0.00012828 * age;
    }

    const bf = 495 / bd - 450;
    const clampedBf = Math.min(
      gender === 'male' ? 55 : 60,
      Math.max(gender === 'male' ? 3 : 8, parseFloat(bf.toFixed(1)))
    );

    return {
      bodyFatPercent: clampedBf,
      bodyDensity: parseFloat(bd.toFixed(5)),
      limitations,
      reference: 'Jackson & Pollock (1978/1980) 7-Site Comprehensive Protocol & Siri (1961)',
      formulaDetails: `${gender === 'male' ? 'Pria' : 'Wanita'} 7-Site: S7 = ${s7}mm, BD = ${bd.toFixed(4)}. %BF = (495/BD) - 450`,
    };
  }
}

/**
 * Klasifikasi Persentase Lemak Tubuh (Kategori ACE - American Council on Exercise)
 */
export function getBodyFatCategory(bodyFatPercent: number, gender: 'male' | 'female'): string {
  if (gender === 'male') {
    if (bodyFatPercent < 3) return 'Perlu Evaluasi Input (< 3%)';
    if (bodyFatPercent < 6) return 'Lemak Esensial (2–5%)';
    if (bodyFatPercent <= 13) return 'Atletis (6–13%)';
    if (bodyFatPercent <= 17) return 'Kebugaran Prima (14–17%)';
    if (bodyFatPercent <= 24) return 'Rata-rata Sehat (18–24%)';
    if (bodyFatPercent >= 45) return 'Perlu Konfirmasi Data (>= 45%)';
    return 'Di Atas Rata-rata (25–44%)';
  } else {
    if (bodyFatPercent < 8) return 'Perlu Evaluasi Input (< 8%)';
    if (bodyFatPercent < 14) return 'Lemak Esensial (10–13%)';
    if (bodyFatPercent <= 20) return 'Atletis (14–20%)';
    if (bodyFatPercent <= 24) return 'Kebugaran Prima (21–24%)';
    if (bodyFatPercent <= 31) return 'Rata-rata Sehat (25–31%)';
    if (bodyFatPercent >= 50) return 'Perlu Konfirmasi Data (>= 50%)';
    return 'Di Atas Rata-rata (32–49%)';
  }
}

/**
 * Wawasan Fitness Berdasarkan Komposisi Tubuh & Tujuan Latihan
 */
export function generateFitnessInsights(params: {
  goal: FitnessGoal;
  bodyFatPercent?: number;
  fatFreeMassKg?: number;
  waistToHeightRatio?: number;
  isResistanceTrained?: boolean;
}): string[] {
  const insights: string[] = [];
  const { goal, bodyFatPercent, fatFreeMassKg, waistToHeightRatio, isResistanceTrained } = params;

  if (bodyFatPercent !== undefined) {
    if (goal === 'muscle_building') {
      if (bodyFatPercent < 10) {
        insights.push(
          'Tingkat lemak tubuh sangat rendah. Surplus kalori terencana (+250–400 kkal) dan progresif beban akan sangat mendukung laju hipertrofi optimal.'
        );
      } else if (bodyFatPercent <= 18) {
        insights.push(
          'Komposisi tubuh berada pada zona optimal untuk hipertrofi (lean bulking) tanpa penumpukan lemak berlebih.'
        );
      } else {
        insights.push(
          'Fokuskan latihan beban teratur dengan kalori pemeliharaan (maintenance) untuk rekomposisi tubuh (menaikkan otot sekaligus membakar lemak).'
        );
      }
    } else if (goal === 'fat_loss') {
      insights.push(
        'Fokus utama adalah mempertahankan massa bebas lemak (FFM) dengan konsumsi protein cukup (1.6–2.2g/kg BB) dan latihan beban, bukan sekadar defisit kalori ekstrem.'
      );
    } else {
      insights.push(
        'Pertahankan konsistensi latihan 3–4 hari per minggu untuk memelihara kebugaran fungsional dan kesehatan metabolik.'
      );
    }
  }

  if (fatFreeMassKg && fatFreeMassKg > 0) {
    insights.push(
      `Massa Bebas Lemak (FFM) terestimasi ~${fatFreeMassKg.toFixed(1)} kg mencakup tulang, organ, air tubuh, dan otot. Jadikan tren FFM ini sebagai indikator retensi jaringan aktif.`
    );
  }

  if (waistToHeightRatio) {
    if (waistToHeightRatio >= 0.5) {
      insights.push(
        'Rasio lingkar pinggang terhadap tinggi berada di zona perhatian (> 0.50). Aktivitas aerobik ringan pasca-latihan beban dan pengurangan gula sederhana dapat membantu mengecilkan lingkar pinggang secara bertahap.'
      );
    } else {
      insights.push(
        'Rasio pinggang terhadap tinggi tubuh berada dalam kategori sehat (< 0.50), menandakan distribusi lemak sentral yang baik.'
      );
    }
  }

  return insights;
}

/**
 * PIPELINE UTAMA: Menghitung Metrik Komposisi Tubuh Secara Lengkap & Modular
 */
export function calculateFullBodyComposition(params: {
  method: BodyCompMethodId;
  gender: 'male' | 'female';
  age: number;
  heightCm: number;
  weightKg: number;
  goal?: FitnessGoal;
  isResistanceTrained?: boolean;
  circumferences?: BodyCircumferences;
  skinfold?: {
    protocol: SkinfoldProtocol;
    measurements: SkinfoldMeasurements;
  };
  externalBia?: ExternalBiaRecord;
}): {
  success: boolean;
  metrics?: BodyCompositionMetrics;
  error?: string;
} {
  const {
    method,
    gender,
    age,
    heightCm,
    weightKg,
    goal = 'muscle_building',
    isResistanceTrained = false,
    circumferences,
    skinfold,
    externalBia,
  } = params;

  // Validasi dasar
  if (weightKg < VALIDATION_LIMITS.weightKg.min || weightKg > VALIDATION_LIMITS.weightKg.max) {
    return { success: false, error: `Berat badan (${weightKg} kg) berada di luar rentang fisiologis valid (${VALIDATION_LIMITS.weightKg.min}–${VALIDATION_LIMITS.weightKg.max} kg).` };
  }
  if (heightCm < VALIDATION_LIMITS.heightCm.min || heightCm > VALIDATION_LIMITS.heightCm.max) {
    return { success: false, error: `Tinggi badan (${heightCm} cm) berada di luar rentang fisiologis valid (${VALIDATION_LIMITS.heightCm.min}–${VALIDATION_LIMITS.heightCm.max} cm).` };
  }
  if (age < VALIDATION_LIMITS.age.min || age > VALIDATION_LIMITS.age.max) {
    return { success: false, error: `Usia (${age} tahun) berada di luar rentang pengujian (${VALIDATION_LIMITS.age.min}–${VALIDATION_LIMITS.age.max} tahun).` };
  }

  // 1. BMI calculation
  const bmiResult = calculateBMI(weightKg, heightCm, age, isResistanceTrained);

  // 2. WHtR calculation (jika ada lingkar pinggang)
  const whtrResult = calculateWHtR(circumferences?.waistCm, heightCm);

  let bodyFatPercent: number | undefined;
  let methodLabel = '';
  let scientificReference = '';
  let formulaDetails = '';
  const limitations: string[] = [];

  // Hitung berdasarkan metode
  if (method === 'practical_circumference') {
    methodLabel = 'Metode Praktis (Lingkar Tubuh U.S. Navy)';
    if (!circumferences?.waistCm || !circumferences?.neckCm) {
      return {
        success: false,
        error: 'Metode Praktis membutuhkan data lingkar pinggang dan leher yang lengkap.',
      };
    }

    const navyRes = calculateUSNavyBodyFat({
      gender,
      age,
      heightCm,
      waistCm: circumferences.waistCm,
      neckCm: circumferences.neckCm,
      hipCm: circumferences.hipCm,
    });

    if (navyRes.error) {
      return { success: false, error: navyRes.error };
    }

    bodyFatPercent = navyRes.bodyFatPercent;
    scientificReference = navyRes.reference;
    formulaDetails = navyRes.formulaDetails;
    limitations.push(...navyRes.limitations);
  } else if (method === 'skinfold_caliper') {
    methodLabel = 'Metode Skinfold Caliper (Jackson & Pollock)';
    if (!skinfold || !skinfold.measurements) {
      return {
        success: false,
        error: 'Data pengukuran lipatan kulit (skinfold caliper dalam mm) belum diisi.',
      };
    }

    const sfRes = calculateSkinfoldBodyFat({
      protocol: skinfold.protocol,
      gender,
      age,
      skinfolds: skinfold.measurements,
    });

    if (sfRes.error) {
      return { success: false, error: sfRes.error };
    }

    bodyFatPercent = sfRes.bodyFatPercent;
    scientificReference = sfRes.reference;
    formulaDetails = sfRes.formulaDetails;
    limitations.push(...sfRes.limitations);
  } else if (method === 'athlete_tracking') {
    methodLabel = 'Pelacakan Proporsi Atlet & Antropometri Lengkap';
    scientificReference = 'Pemantauan Antropometri Proporsi Otot & U.S. Navy Formula';

    // Jika ada lingkar pinggang dan leher, hitung estimasi US Navy
    if (circumferences?.waistCm && circumferences?.neckCm) {
      const navyRes = calculateUSNavyBodyFat({
        gender,
        age,
        heightCm,
        waistCm: circumferences.waistCm,
        neckCm: circumferences.neckCm,
        hipCm: circumferences.hipCm,
      });
      if (navyRes.bodyFatPercent !== undefined) {
        bodyFatPercent = navyRes.bodyFatPercent;
        formulaDetails = `Estimasi lemak via US Navy: ${navyRes.formulaDetails}. Ukuran anggota tubuh digunakan untuk melacak simetri proporsi.`;
        limitations.push(...navyRes.limitations);
      }
    } else if (externalBia?.bodyFatPercent) {
      bodyFatPercent = externalBia.bodyFatPercent;
      formulaDetails = `Persentase lemak dari input perangkat eksternal (${externalBia.deviceBrandOrModel || 'Timbangan BIA'}).`;
      limitations.push('Data berasal dari perangkat eksternal pengguna dan tidak dihitung secara independen oleh formula internal StartSehat.');
    } else {
      formulaDetails = 'Fokus pada pelacakan ukuran lingkar anggota tubuh (lengan, paha, dada) tanpa estimasi persentase lemak tubuh.';
      limitations.push('Persentase lemak belum dapat dihitung karena variabel pinggang dan leher belum lengkap.');
    }
  }

  // Derived metrics
  let fatMassKg: number | undefined;
  let fatFreeMassKg: number | undefined;
  let bodyFatCategory: string | undefined;

  if (bodyFatPercent !== undefined) {
    fatMassKg = parseFloat(((weightKg * bodyFatPercent) / 100).toFixed(1));
    fatFreeMassKg = parseFloat((weightKg - fatMassKg).toFixed(1));
    bodyFatCategory = getBodyFatCategory(bodyFatPercent, gender);
  }

  const fitnessInsights = generateFitnessInsights({
    goal,
    bodyFatPercent,
    fatFreeMassKg,
    waistToHeightRatio: whtrResult.ratio,
    isResistanceTrained,
  });

  const metrics: BodyCompositionMetrics = {
    bmi: bmiResult.bmi,
    bmiCategory: bmiResult.category,
    bmiNote: bmiResult.note,
    bodyFatPercent,
    bodyFatCategory,
    fatMassKg,
    fatFreeMassKg,
    waistToHeightRatio: whtrResult.ratio,
    waistToHeightCategory: whtrResult.category,
    methodUsed: method,
    methodLabel,
    scientificReference,
    formulaDetails,
    isAdolescent: bmiResult.isAdolescent,
    limitations,
    fitnessInsights,
  };

  return { success: true, metrics };
}
