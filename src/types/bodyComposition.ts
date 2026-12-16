export type BodyCompMethodId =
  | 'practical_circumference'
  | 'skinfold_caliper'
  | 'athlete_tracking';

export type SkinfoldProtocol = 'jackson_pollock_3' | 'jackson_pollock_7';

export interface BodyCircumferences {
  waistCm?: number;       // Pinggang / perut (pada pusar untuk pria, pinggang tersempit untuk wanita)
  neckCm?: number;        // Leher (tepat di bawah jakun / laring)
  hipCm?: number;         // Pinggul (bagian terlebar bokong, penting untuk wanita)
  chestCm?: number;       // Dada
  upperArmCm?: number;    // Lengan atas / bisep
  forearmCm?: number;     // Lengan bawah
  thighCm?: number;       // Paha tengah
  calfCm?: number;        // Betis
  shoulderCm?: number;    // Bahu / deltoid
}

export interface SkinfoldMeasurements {
  chestMm?: number;       // Dada
  abdomenMm?: number;     // Perut (2cm lateral pusar)
  thighMm?: number;       // Paha tengah anterior
  tricepsMm?: number;     // Trisep posterior
  subscapularMm?: number; // Subskapula (bawah belikat)
  midaxillaryMm?: number; // Midaksila garis ketiak
  suprailiacMm?: number;  // Suprailiaka (di atas tulang panggul)
}

export interface ExternalBiaRecord {
  deviceBrandOrModel?: string;
  bodyFatPercent?: number;
  muscleMassKg?: number;
  waterPercent?: number;
  recordedAt: string;
}

export interface BodyCompositionMetrics {
  bmi: number;
  bmiCategory: string;
  bmiNote?: string;
  bodyFatPercent?: number;
  bodyFatCategory?: string;
  fatMassKg?: number;
  fatFreeMassKg?: number;
  waistToHeightRatio?: number;
  waistToHeightCategory?: string;
  methodUsed: BodyCompMethodId;
  methodLabel: string;
  scientificReference: string;
  formulaDetails: string;
  isAdolescent: boolean;
  limitations: string[];
  fitnessInsights: string[];
}

export interface BodyCompositionEntry {
  id: string;
  date: string;
  timestamp: number;
  weightKg: number;
  heightCm: number;
  age: number;
  gender: 'male' | 'female';
  method: BodyCompMethodId;
  circumferences?: BodyCircumferences;
  skinfold?: {
    protocol: SkinfoldProtocol;
    measurements: SkinfoldMeasurements;
  };
  externalBia?: ExternalBiaRecord;
  metrics: BodyCompositionMetrics;
  notes?: string;
}
