import {
  AvailableEquipment,
  SpecificEquipment,
  DumbbellLoadType,
  ResistanceEquipmentType,
  UserProfile,
} from '../types';

export type CapabilityCategory = 'bodyweight' | 'dumbbell' | 'gym_machine';

export type CapabilityMeasurementMode =
  | 'reps'
  | 'duration'
  | 'load_reps'
  | 'bodyweight_optional_load'
  | 'assisted_load_reps';

export type RegistryGroup = 'main_workout' | 'warmup_mobility';
export type WarmupMobilityRole = 'warmup_activation' | 'mobility_stretching';

export interface ExerciseCapabilityDefinition {
  id: string;
  name: string;
  category: CapabilityCategory;
  categoryLabel: string;
  subcategory: 'chest' | 'shoulders' | 'triceps' | 'back' | 'biceps' | 'legs' | 'core' | 'full_body';
  targetMuscleGroup: string;
  equipmentType: ResistanceEquipmentType | 'bodyweight';
  equipmentLabel: string;
  isTimeBased?: boolean;
  measurementMode?: CapabilityMeasurementMode;
  supportsOptionalLoad?: boolean;
  unit: string;
  defaultVariations: string[];
  requiresEquipment?: SpecificEquipment[];
  description: string;
  supportedLoadTypes?: { value: DumbbellLoadType; label: string }[];
  defaultLoadType?: DumbbellLoadType;
  registryGroup?: RegistryGroup;
  warmupMobilityRole?: WarmupMobilityRole;
}

// --------------------------------------------------------------------------
// DEFINISI KEMAMPUAN GERAKAN UTAMA STARTSET (MAIN WORKOUT REGISTRY)
// Hanya memuat latihan utama, aksesori hipertrofi bernilai, dan core fungsional.
// Gerakan pemanasan, aktivasi, mobilitas, dan stretching dipisahkan ke
// WARMUP_MOBILITY_CAPABILITY_EXERCISES agar tidak masuk ke generator utama.
// --------------------------------------------------------------------------

export const BODYWEIGHT_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = [
  {
    id: 'push_up',
    name: 'Push-Up',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada, Bahu Depan, Trisep, Core',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Lantai / Matras)',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Standard Floor Push-Up',
      'Tempo Floor Push-Up 3-1-1',
    ],
    description: 'Tolok ukur utama kekuatan dorong horizontal tubuh bagian atas dan stabilitas core.',
  },
  {
    id: 'pull_up',
    name: 'Pull-Up',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung (Lats), Bisep, Forearms',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Palang Pull-Up Bar',
    isTimeBased: false,
    measurementMode: 'bodyweight_optional_load',
    supportsOptionalLoad: true,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Standard Pull-Up (Overhand Grip)',
      'Chin-Up (Underhand Grip)',
      'Neutral Grip Pull-Up',
      'Negative Pull-Up (Eksentrik Terkontrol)',
      'Dead Hang (Gantungan Statis)',
      'Assisted Pull-Up (Bantuan Kaki / Band)',
      'Chest-to-Bar Pull-Up',
      'Weighted Pull-Up (Beban Tambahan)',
    ],
    supportedLoadTypes: [
      { value: 'bodyweight', label: 'Berat Tubuh Sendiri (Bodyweight)' },
      { value: 'total_both', label: 'Beban Tambahan Belt / Dumbbell (kg)' },
    ],
    defaultLoadType: 'bodyweight',
    requiresEquipment: ['pull_up_bar'],
    description: 'Tolok ukur puncak kekuatan tarikan vertikal. Menentukan resep progresi punggung.',
  },
  {
    id: 'bodyweight_squat',
    name: 'Bodyweight Squat',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps, Glutes, Hamstrings',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Lantai)',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Bodyweight Air Squat (Standar)',
      'Bodyweight Squat Terkontrol',
      'Tempo Squat 3-1-1 (Time Under Tension)',
    ],
    description: 'Fondasi kekuatan tungkai bawah dan mobilitas panggul serta pergelangan kaki.',
  },
  {
    id: 'bodyweight_lunge',
    name: 'Lunge',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps, Glutes, Hamstrings, Keseimbangan',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Lantai)',
    isTimeBased: false,
    unit: 'repetisi per sisi',
    defaultVariations: [
      'Forward Bodyweight Lunge di Lantai',
    ],
    description: 'Latihan unilateral penting untuk mendeteksi dan memperbaiki ketimpangan kekuatan antar kaki.',
  },
  {
    id: 'plank',
    name: 'Plank',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Transversus Abdominis, Rectus Abdominis, Lower Back',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Matras)',
    isTimeBased: true,
    unit: 'detik',
    defaultVariations: [
      'Forearm Plank (Siku di Lantai)',
      'High Plank (Palm Plank / Posisi Push-up)',
      'Side Plank (Per Sisi)',
    ],
    description: 'Daya tahan isometrik inti tubuh (core endurance) untuk proteksi tulang belakang bawah.',
  },
  {
    id: 'glute_bridge',
    name: 'Glute Bridge',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Gluteus Maximus, Hamstrings, Pinggul',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Matras)',
    isTimeBased: false,
    unit: 'repetisi terkontrol',
    defaultVariations: [
      'Standard Two-Leg Glute Bridge',
      'Single-Leg Glute Bridge',
      'Elevated Feet Glute Bridge',
    ],
    description: 'Aktivasi otot bokong dan pola hip hinge tanpa beban aksial pada tulang belakang.',
  },
  {
    id: 'inverted_row',
    name: 'Inverted Row (Australian Pull-Up)',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung Tengah, Rhomboids, Biceps',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Palang Rendah / Smith Machine / Meja Kokoh',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Inverted Horizontal Bodyweight Row',
      'Feet-Elevated Inverted Row',
      'Bent-Knee Inverted Row (Kaki Ditekuk)',
      'Straight-Leg Inverted Row (Kaki Lurus)',
    ],
    description: 'Tolok ukur tarikan horizontal bodyweight ramah pemula sebelum atau mendampingi pull-up.',
  },
  {
    id: 'bodyweight_dips',
    name: 'Dips (Parallel Bar / Bench)',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'triceps',
    targetMuscleGroup: 'Triceps, Dada Bawah, Bahu Depan',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Parallel Bars / Bangku Stabil',
    isTimeBased: false,
    measurementMode: 'bodyweight_optional_load',
    supportsOptionalLoad: true,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Parallel Bar Dips',
    ],
    supportedLoadTypes: [
      { value: 'bodyweight', label: 'Berat Tubuh Sendiri (Bodyweight)' },
      { value: 'total_both', label: 'Beban Tambahan Belt / Dumbbell (kg)' },
    ],
    defaultLoadType: 'bodyweight',
    description: 'Latihan dorong vertikal ke bawah dengan beban tubuh untuk kekuatan trisep dan dada.',
  },
  {
    id: 'pike_push_up',
    name: 'Pike Push-Up & Bodyweight Overhead Press',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu (Anterior Deltoid), Trisep, Dada Atas',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Lantai / Dinding)',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Pike Push-Up di Lantai',
      'Elevated Pike Push-Up (Kaki di Bangku)',
    ],
    description: 'Pola dorong vertikal bodyweight untuk melatih bahu tanpa memerlukan beban eksternal.',
  },
  {
    id: 'bodyweight_rdl_hinge',
    name: 'Single-Leg RDL & Bodyweight Hip Hinge',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Hamstrings, Gluteus Maximus, Keseimbangan Pinggul',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Lantai / Matras)',
    isTimeBased: false,
    unit: 'repetisi per sisi',
    defaultVariations: [
      'Single-Leg Romanian Deadlift (Bodyweight)',
      'Bodyweight Romanian Deadlift (Dua Kaki)',
    ],
    description: 'Melatih pola hip hinge dan stabilitas hamstring-bokong tanpa beban barbel atau dumbbell.',
  },
  {
    id: 'sliding_hamstring_curl',
    name: 'Sliding Floor Hamstring Curl',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Hamstrings (Kontraksi Konsentrik & Eksentrik), Glutes',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras / Slider Lantai',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Two-Leg Sliding Floor Curl',
      'Single-Leg Sliding Hamstring Curl',
      'Eccentric-Only Sliding Curl',
    ],
    description: 'Isolasi fleksi lutut untuk kekuatan dan hipertrofi otot hamstring di rumah tanpa mesin leg curl.',
    registryGroup: 'main_workout',
  },
  {
    id: 'standing_side_leg_lift',
    name: 'Standing Side Leg Lifts (Hip Abduction)',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'legs',
    targetMuscleGroup: 'Gluteus Medius & Minimus (Abduktor Pinggul)',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tembok / Tanpa Alat',
    isTimeBased: false,
    unit: 'repetisi per sisi',
    defaultVariations: [
      'Wall-Supported Standing Side Leg Lift',
      'Free-Standing Hip Abduction',
    ],
    description: 'Penguatan abduktor pinggul untuk stabilitas lutut saat berjalan, berlari, dan jongkok.',
  },
  {
    id: 'bodyweight_thruster',
    name: 'Bodyweight Thruster (Squat to Reach)',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'full_body',
    targetMuscleGroup: 'Quadriceps, Glutes, Bahu, Sistem Kardiorespirasi',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Tanpa Alat (Matras / Lantai)',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Bodyweight Thruster (Tempo Terkontrol)',
      'Fast Conditioning Squat-to-Press',
    ],
    description: 'Kombinasi squat ke dorongan lengan vertikal bodyweight untuk kebugaran metabolik.',
  },
  {
    id: 'mountain_climbers',
    name: 'Mountain Climbers',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Core Anterior, Hip Flexors, Bahu, Kardio',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras / Lantai',
    isTimeBased: true,
    unit: 'detik',
    defaultVariations: [
      'Mountain Climbers Terkontrol',
      'Cross-Body Mountain Climbers',
      'Slow Tempo Knee-to-Chest',
    ],
    description: 'Latihan pengondisian inti tubuh berbasis durasi dengan beban tubuh.',
  },
  {
    id: 'bicycle_crunches',
    name: 'Bicycle Crunches',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Obliques & Rectus Abdominis',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras',
    isTimeBased: false,
    unit: 'repetisi total',
    defaultVariations: [
      'Bicycle Crunches Terkontrol',
      'Slow Tempo Oblique Hold Crunch',
    ],
    description: 'Rotasi batang tubuh terkontrol untuk menguatkan otot perut samping dan depan.',
  },
  {
    id: 'russian_twist',
    name: 'Russian Twists',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Obliques, Transversus Abdominis, Rotasi Core',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras (Opsional Beban Ringan)',
    isTimeBased: false,
    measurementMode: 'bodyweight_optional_load',
    supportsOptionalLoad: true,
    unit: 'repetisi total',
    defaultVariations: [
      'Russian Twists (Tanpa Beban / Tumit di Lantai)',
      'Russian Twists (Kaki Terangkat)',
      'Russian Twists (Beban Ringan)',
    ],
    supportedLoadTypes: [
      { value: 'bodyweight', label: 'Tanpa Beban (Bodyweight)' },
      { value: 'total_both', label: 'Beban Dumbbell / Plate Tambahan (kg)' },
    ],
    defaultLoadType: 'bodyweight',
    description: 'Melatih stabilitas dan kekuatan rotasi otot perut tanpa wajib menggunakan beban tambahan.',
  },
  {
    id: 'weighted_crunch',
    name: 'Abdominal / Weighted Crunch',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Rectus Abdominis (Otot Perut Depan)',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras (Opsional Dumbbell Ringan)',
    isTimeBased: false,
    measurementMode: 'bodyweight_optional_load',
    supportsOptionalLoad: true,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Weighted Crunch (Dumbbell di Dada)',
      'Bodyweight Floor Crunch',
    ],
    supportedLoadTypes: [
      { value: 'bodyweight', label: 'Tanpa Beban (Bodyweight)' },
      { value: 'total_both', label: 'Beban Dumbbell / Cable Tambahan (kg)' },
    ],
    defaultLoadType: 'bodyweight',
    description: 'Fleksi tulang belakang atas terkontrol di matras; dapat dicatat dengan beban tambahan maupun bodyweight murni.',
  },
  {
    id: 'pallof_press',
    name: 'Pallof Press (Anti-Rotasi Core)',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Obliques & Deep Core Anti-Rotation',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras / Resistance Band',
    isTimeBased: false,
    unit: 'repetisi per sisi',
    defaultVariations: [
      'Standing Band Pallof Press',
      'Seated Band Pallof Press',
      'Tall-Kneeling Anti-Rotation Hold',
    ],
    description: 'Melatih ketahanan tulang belakang terhadap gaya puntiran lateral tanpa kompresi pinggang.',
  },
  {
    id: 'hanging_leg_raise',
    name: 'Hanging Knee / Leg Raise',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Lower Abs, Hip Flexors, Grip Strength',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Palang Pull-Up Bar',
    isTimeBased: false,
    unit: 'repetisi bersih',
    defaultVariations: [
      'Hanging Knee Raise (Lutut Ditekuk)',
      'Hanging Straight Leg Raise',
      'Toes-to-Bar Controlled',
    ],
    requiresEquipment: ['pull_up_bar'],
    description: 'Penguatan otot perut bawah sekaligus melatih ketahanan genggaman pada palang gantung.',
  },
  {
    id: 'lying_leg_raise',
    name: 'Lying Straight Leg Raise',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'core',
    targetMuscleGroup: 'Otot Perut Bawah, Quadriceps, Hip Flexors',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Matras',
    isTimeBased: false,
    unit: 'repetisi per kaki',
    defaultVariations: [
      'Single-Leg Straight Raise (Matras)',
      'Two-Leg Controlled Lowering',
    ],
    description: 'Latihan penguatan pinggul dan perut bawah secara telentang tanpa membebani sendi lutut.',
  },
  {
    id: 'resistance_band_row',
    name: 'Resistance Band Row',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung Tengah (Rhomboids, Traps, Lats)',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Resistance Band',
    isTimeBased: false,
    unit: 'repetisi terkontrol',
    defaultVariations: [
      'Seated Resistance Band Row',
      'Standing Anchored Band Row',
    ],
    requiresEquipment: ['resistance_bands'],
    description: 'Tarikan horizontal menggunakan tegangan progresif resistance band untuk penguatan belikat.',
  },
  {
    id: 'resistance_band_lat_pulldown',
    name: 'Resistance Band Overhead Lat Pulldown',
    category: 'bodyweight',
    categoryLabel: 'A. Gerakan Tanpa Alat / Berat Badan',
    subcategory: 'back',
    targetMuscleGroup: 'Latissimus Dorsi, Rhomboids, Biceps',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Resistance Band',
    isTimeBased: false,
    unit: 'repetisi terkontrol',
    defaultVariations: [
      'Kneeling Band Overhead Pulldown',
      'Standing Band Straight-Arm Pulldown',
    ],
    requiresEquipment: ['resistance_bands'],
    description: 'Alternatif tarikan vertikal rumah untuk melatih lebar otot punggung tanpa palang pull-up.',
  },
];

export const DUMBBELL_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = [
  {
    id: 'dumbbell_shoulder_press',
    name: 'Dumbbell Shoulder Press',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu (Anterior & Lateral Deltoid), Trisep',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Standing Dumbbell Shoulder Press',
      'Seated Dumbbell Shoulder Press (Duduk)',
      'Neutral Grip Dumbbell Press',
      'Arnold Press',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Dorongan vertikal utama bahu dengan dumbbell independen untuk melatih stabilitas sendi.',
  },
  {
    id: 'dumbbell_lateral_raise',
    name: 'Dumbbell Lateral Raise',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu Samping (Lateral Deltoid)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Standing Lateral Raise (Berdiri)',
      'Seated Lateral Raise (Duduk)',
      'Chest-Supported Incline Lateral Raise',
    ],
    supportedLoadTypes: [{ value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' }],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Isolasi bahu samping untuk tampilan bahu lebar dan estetika tubuh v-taper.',
  },
  {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Chest Press / Floor Press',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada (Pectoralis Major), Bahu Depan, Trisep',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell + Bench / Matras',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Flat Dumbbell Bench Press (Di Bangku)',
      'Dumbbell Floor Press (Di Lantai / Matras)',
      'Incline Dumbbell Press (Kemiringan 30°)',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Tekanan dada dengan dumbbell memungkinkan rentang gerak natural dan ramah bahu.',
  },
  {
    id: 'dumbbell_biceps_curl',
    name: 'Dumbbell Biceps Curl',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'biceps',
    targetMuscleGroup: 'Bisep (Biceps Brachii)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Standing Dumbbell Curl (Supinasi)',
      'Seated Incline Dumbbell Curl',
      'Alternating Dumbbell Curl',
      'Concentration Curl',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Tekukan lengan supinasi untuk pertumbuhan dan puncak otot bisep.',
  },
  {
    id: 'hammer_curl',
    name: 'Hammer Curl',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'biceps',
    targetMuscleGroup: 'Brachialis, Brachioradialis, Lengan Bawah',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Standing Hammer Curl (Genggaman Netral)',
      'Cross-Body Hammer Curl',
      'Seated Hammer Curl',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Genggaman netral melatih ketebalan lengan atas dan kekuatan cengkeraman tangan.',
  },
  {
    id: 'one_arm_dumbbell_row',
    name: 'One-Arm Dumbbell Row',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung (Lats, Rhomboids, Rear Delts)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell + Tumpuan Bangku / Lutut',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'One-Arm Dumbbell Row di Bangku',
      'One-Arm Dumbbell Row Terkontrol',
    ],
    supportedLoadTypes: [{ value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' }],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Tarikan horizontal unilateral untuk keseimbangan ketebalan otot punggung kiri dan kanan.',
  },
  {
    id: 'dumbbell_romanian_deadlift',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'legs',
    targetMuscleGroup: 'Hamstrings, Glutes, Erector Spinae',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell / total',
    defaultVariations: [
      'Standard Dumbbell RDL (Dua Kaki)',
      'Single-Leg Dumbbell RDL (Keseimbangan)',
      'Staggered Stance Dumbbell RDL (B-Stance)',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Pola hip hinge esensial untuk rantai posterior tubuh tanpa beban kompresi barbell tinggi.',
  },
  {
    id: 'dumbbell_goblet_squat',
    name: 'Dumbbell Goblet Squat',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps, Glutes, Core',
    equipmentType: 'dumbbell',
    equipmentLabel: '1 Dumbbell di Depan Dada',
    isTimeBased: false,
    unit: 'kg total dumbbell',
    defaultVariations: [
      'Goblet Squat (Didekap di Dada)',
      'Goblet Box Squat (Sentuh Bangku)',
      'Heels-Elevated Goblet Squat (Fokus Quads)',
    ],
    supportedLoadTypes: [{ value: 'total_both', label: 'Berat 1 Dumbbell yang Didekap (kg)' }],
    defaultLoadType: 'total_both',
    requiresEquipment: ['dumbbells'],
    description: 'Jongkok dengan beban di dada membantu menjaga postur tubuh tegak alami.',
  },
  {
    id: 'overhead_dumbbell_triceps_extension',
    name: 'Overhead Dumbbell Triceps Extension',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'triceps',
    targetMuscleGroup: 'Trisep (Long Head Stretch)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Two-Hand Overhead Extension (1 Dumbbell)',
      'Single-Arm Overhead Extension (1 Sisi)',
      'Seated Overhead Extension',
    ],
    supportedLoadTypes: [{ value: 'per_dumbbell', label: 'Beban Dumbbell (kg)' }],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Ekstensi trisep di posisi lengan terangkat untuk peregangan optimal kepala panjang trisep.',
  },
  {
    id: 'dumbbell_floor_fly',
    name: 'Dumbbell Chest Fly / Floor Fly',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'chest',
    targetMuscleGroup: 'Pectoralis Major (Adduksi Dada)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell & Matras / Bench',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Flat Bench Dumbbell Fly',
      'Incline Dumbbell Fly',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Isolasi rentang regangan dada dengan dumbbell yang aman bagi sendi bahu di matras maupun bench.',
  },
  {
    id: 'dumbbell_rear_delt_fly',
    name: 'Dumbbell Rear Delt Fly',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu Belakang (Posterior Deltoid) & Rhomboids',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell Ringan',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Standing Bent-Over Rear Delt Fly',
      'Seated Bent-Over Rear Delt Fly',
      'Chest-Supported Incline Rear Delt Fly',
    ],
    supportedLoadTypes: [{ value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' }],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Membentuk bahu belakang dan menjaga keseimbangan postur tarik terhadap gerakan press.',
  },
  {
    id: 'dumbbell_triceps_kickback',
    name: 'Dumbbell Triceps Kickback',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'triceps',
    targetMuscleGroup: 'Trisep (Lateral & Long Head Peak Contraction)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Two-Arm Bent-Over Kickback',
      'Single-Arm Supported Kickback',
    ],
    supportedLoadTypes: [{ value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' }],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Isolasi ekstensi siku puncak pada otot trisep dengan posisi torso membungkuk netral.',
  },
  {
    id: 'dumbbell_pullover',
    name: 'Dumbbell Pullover',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'back',
    targetMuscleGroup: 'Latissimus Dorsi, Serratus Anterior, Dada Atas',
    equipmentType: 'dumbbell',
    equipmentLabel: '1 Dumbbell & Matras / Bench',
    isTimeBased: false,
    unit: 'kg total dumbbell',
    defaultVariations: [
      'Floor Dumbbell Pullover (Di Matras)',
      'Cross-Bench Dumbbell Pullover',
    ],
    supportedLoadTypes: [
      { value: 'total_both', label: 'Berat 1 Dumbbell (kg)' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
    ],
    defaultLoadType: 'total_both',
    requiresEquipment: ['dumbbells'],
    description: 'Ekstensi bahu rentang penuh untuk melatih latissimus dorsi dan kelenturan rongga dada.',
  },
  {
    id: 'dumbbell_sumo_deadlift',
    name: 'Dumbbell Sumo Deadlift',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'legs',
    targetMuscleGroup: 'Glutes, Adductors, Hamstrings, Lower Back',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    isTimeBased: false,
    unit: 'kg total dumbbell',
    defaultVariations: [
      'Sumo Stance Dumbbell Deadlift (Di Lantai)',
      'Elevated Deficit Dumbbell Sumo Deadlift',
    ],
    supportedLoadTypes: [
      { value: 'total_both', label: 'Total Beban Dumbbell (kg)' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
    ],
    defaultLoadType: 'total_both',
    requiresEquipment: ['dumbbells'],
    description: 'Variasi deadlift kuda-kuda lebar yang memberi penekanan kuat pada glutes dan paha dalam.',
  },
  {
    id: 'dumbbell_thruster',
    name: 'Dumbbell Thruster (Squat to Press)',
    category: 'dumbbell',
    categoryLabel: 'B. Gerakan Dumbbell',
    subcategory: 'full_body',
    targetMuscleGroup: 'Quadriceps, Glutes, Bahu, Core, Daya Tahan',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    isTimeBased: false,
    unit: 'kg per dumbbell',
    defaultVariations: [
      'Two-Arm Dumbbell Thruster',
      'Single-Arm Dumbbell Thruster',
    ],
    supportedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'per_dumbbell',
    requiresEquipment: ['dumbbells'],
    description: 'Gerakan majemuk full-body menggabungkan squat depan dan dorongan bahu eksplosif.',
  },
];

export const GYM_MACHINE_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = [
  {
    id: 'barbell_bench_press',
    name: 'Barbell Bench Press',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada (Pectoralis Major), Anterior Deltoid, Trisep',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic & Flat Bench',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Flat Barbell Bench Press (Standar)',
      'Close-Grip Bench Press (Fokus Trisep)',
      'Spoto Press (Pause di Atas Dada)',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell', 'bench'],
    description: 'Standar emas kekuatan dorong horizontal gym dengan barbell olympic.',
  },
  {
    id: 'incline_bench_press',
    name: 'Incline Bench Press',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada Atas (Clavicular Head), Bahu Depan',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell & Incline Bench 30-45°',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Incline Barbell Bench Press (30°)',
      'Incline Barbell Bench Press (45°)',
      'Incline Smith Machine Press',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell', 'bench'],
    description: 'Fokus hipertrofi dada bagian atas untuk garis dada penuh dan proporsional.',
  },
  {
    id: 'machine_chest_press',
    name: 'Machine Chest Press',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada, Trisep',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Chest Press Duduk',
    isTimeBased: false,
    unit: 'beban pin mesin (kg)',
    defaultVariations: [
      'Seated Machine Chest Press (Pin Stack)',
      'Plate-Loaded Incline Chest Press',
      'Converging Chest Press Machine',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Beban Pin / Plat Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Tekanan dada berpandu yang sangat aman untuk melatih otot hingga mendekati failure.',
  },
  {
    id: 'pec_deck_fly',
    name: 'Pec Deck / Machine Chest Fly',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'chest',
    targetMuscleGroup: 'Isolasi Dada (Adduksi Horizontal)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Pec Deck / Fly',
    isTimeBased: false,
    unit: 'beban pin mesin (kg)',
    defaultVariations: ['Pec Deck Machine Fly', 'Cable Standing Fly'],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Beban Pin Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Isolasi otot dada murni tanpa kelelahan pada trisep.',
  },
  {
    id: 'seated_shoulder_press',
    name: 'Shoulder Press (Barbell / Mesin)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu (Anterior & Medial Deltoid)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Duduk / Mesin Press',
    isTimeBased: false,
    unit: 'kg total / pin',
    defaultVariations: [
      'Seated Barbell Overhead Press',
      'Standing Barbell Military Press (OHP)',
    ],
    supportedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel (kg)' },
      { value: 'machine_stack', label: 'Pin Mesin (kg)' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)' },
    ],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['gym_machine'],
    description: 'Dorongan beban overhead gym untuk kekuatan dan massa bahu maksimal.',
  },
  {
    id: 'cable_lateral_raise',
    name: 'Cable Lateral Raise',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu Samping (Lateral Deltoid)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Kabel Pulley Rendah',
    isTimeBased: false,
    unit: 'pin kabel (kg)',
    defaultVariations: [
      'Single-Arm Cable Lateral Raise',
      'Behind-the-Back Cable Lateral Raise',
      'Cross-Body Cable Lateral Raise',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Tegangan beban konstan di seluruh busur gerakan elevasi lengan.',
  },
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung (Latissimus Dorsi), Bisep',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Lat Pulldown Kabel',
    isTimeBased: false,
    unit: 'pin mesin kabel (kg)',
    defaultVariations: [
      'Wide-Grip Lat Pulldown',
      'Close-Grip Neutral Pulldown (V-Bar)',
      'Underhand Reverse Pulldown',
      'Single-Arm Cable Pulldown',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Mesin (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Latihan tarikan vertikal gym terpopuler untuk melebarkan otot sayap punggung.',
  },
  {
    id: 'seated_cable_row',
    name: 'Seated Cable Row',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung Tengah (Rhomboids, Middle Traps, Lats)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Kabel Duduk (Low Row)',
    isTimeBased: false,
    unit: 'pin mesin kabel (kg)',
    defaultVariations: [
      'Close-Grip V-Bar Seated Row',
      'Wide-Grip Overhand Seated Row',
      'Single-Arm Neutral Cable Row',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Tarikan horizontal stabil dengan tumpuan kaki untuk ketebalan punggung tengah.',
  },
  {
    id: 'barbell_row',
    name: 'Barbell Row (Bent-Over)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'back',
    targetMuscleGroup: 'Lats, Rhomboids, Traps, Lower Back',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Overhand Bent-Over Barbell Row',
      'Underhand Barbell Row (Yates Row)',
      'Pendlay Row (Dead-Stop dari Lantai)',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell'],
    description: 'Gerakan majemuk pembangun ketebalan punggung dan kekuatan postur tulang belakang.',
  },
  {
    id: 'chest_supported_row',
    name: 'Chest-Supported Row',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'back',
    targetMuscleGroup: 'Punggung Tengah & Lats (Bebas Beban Pinggang)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin T-Bar Row / Incline Bench',
    isTimeBased: false,
    unit: 'pin / plat (kg)',
    defaultVariations: [
      'Machine Chest-Supported Row',
      'Plate-Loaded T-Bar Row',
    ],
    supportedLoadTypes: [
      { value: 'machine_stack', label: 'Pin / Plat Mesin (kg)' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
    ],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Sangat aman untuk orang dengan riwayat nyeri pinggang karena dada tertopang sempurna.',
  },
  {
    id: 'cable_triceps_pushdown',
    name: 'Cable Triceps Pushdown',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'triceps',
    targetMuscleGroup: 'Trisep (Lateral & Medial Head)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Kabel Atas (Straight Bar / Rope)',
    isTimeBased: false,
    unit: 'pin kabel (kg)',
    defaultVariations: [
      'Straight Bar Pushdown',
      'Rope Pushdown (Pemisahan Tali di Bawah)',
      'V-Bar Triceps Pushdown',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Gerakan isolasi trisep paling efektif dan minim stres sendi pergelangan.',
  },
  {
    id: 'barbell_ez_biceps_curl',
    name: 'Barbell / EZ-Bar Biceps Curl',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'biceps',
    targetMuscleGroup: 'Bisep (Biceps Brachii)',
    equipmentType: 'barbell',
    equipmentLabel: 'EZ-Bar / Barbell Lurus',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Standing EZ-Bar Curl (Pegangan Miring Ergonomis)',
      'Straight Barbell Curl',
      'Strict Wall Curl (Punggung Nempel Dinding)',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell'],
    description: 'Beban mekanis maksimal untuk memacu hipertrofi bisep.',
  },
  {
    id: 'preacher_curl',
    name: 'Preacher Curl',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'biceps',
    targetMuscleGroup: 'Bisep (Kepala Pendek & Isolasi Murni)',
    equipmentType: 'machine',
    equipmentLabel: 'Bangku Preacher / Mesin Preacher',
    isTimeBased: false,
    unit: 'total kg / pin',
    defaultVariations: [
      'EZ-Bar Preacher Curl',
      'Machine Preacher Curl',
      'Single-Arm Dumbbell Preacher Curl',
    ],
    supportedLoadTypes: [
      { value: 'barbell_total', label: 'Total EZ-Bar (kg)' },
      { value: 'machine_stack', label: 'Pin Mesin (kg)' },
    ],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['gym_machine'],
    description: 'Lengan atas tertumpu di bantalan miring untuk mengeliminasi momentum tubuh.',
  },
  {
    id: 'cable_biceps_curl',
    name: 'Cable Biceps Curl',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'biceps',
    targetMuscleGroup: 'Bisep (Tegangan Konstan)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Kabel Bawah (Straight Bar / Handle)',
    isTimeBased: false,
    unit: 'pin kabel (kg)',
    defaultVariations: [
      'Straight Bar Cable Curl',
      'Rope Hammer Cable Curl',
      'Bayesian Cable Curl (Lengan di Belakang Tubuh)',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Menjaga otot bisep tetap berada di bawah tegangan bahkan di titik bawah gerakan.',
  },
  {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps, Glutes, Hamstrings, Core',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic & Squat Rack',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'High-Bar Back Squat (Fokus Quads)',
      'Low-Bar Back Squat (Fokus Rantai Posterior)',
      'Box Squat Barbell',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell'],
    description: 'Raja gerakan kaki compound untuk membangun kekuatan sistemik seluruh tubuh.',
  },
  {
    id: 'leg_press',
    name: 'Leg Press',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps, Glutes, Hamstrings',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Leg Press 45°',
    isTimeBased: false,
    unit: 'total plat / pin (kg)',
    defaultVariations: [
      'Standard Foot Stance Leg Press',
      'High-and-Wide Foot Placement (Fokus Glutes)',
      'Single-Leg Leg Press (Unilateral)',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Total Plat / Pin Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Memungkinkan pembebanan tungkai tinggi tanpa kompresi pada tulang punggung atas.',
  },
  {
    id: 'leg_extension',
    name: 'Leg Extension',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Isolasi Quadriceps (Rectus Femoris)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Seated Leg Extension',
    isTimeBased: false,
    unit: 'pin mesin (kg)',
    defaultVariations: [
      'Standard Bilateral Leg Extension',
      'Single-Leg Extension (Unilateral)',
      'Toes-In / Toes-Out Variation',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Beban Pin Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Satu-satunya gerakan yang melatih rectus femoris pada posisi ekstensi lutut terisolasi.',
  },
  {
    id: 'seated_leg_curl',
    name: 'Seated Leg Curl',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Isolasi Hamstrings (Fleksi Lutut)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Seated / Lying Leg Curl',
    isTimeBased: false,
    unit: 'pin mesin (kg)',
    defaultVariations: [
      'Seated Leg Curl (Regangan Pinggul Lebih Tinggi)',
      'Lying Leg Curl (Tengkurap)',
      'Single-Leg Curl',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Beban Pin Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Kunci perlindungan ligamen lutut dan keseimbangan rasio kekuatan quads-to-hamstrings.',
  },
  {
    id: 'romanian_deadlift',
    name: 'Romanian Deadlift (Barbell)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Hamstrings, Gluteus Maximus, Lower Back',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Standard Barbell RDL',
      'Snatch-Grip RDL (Pegang Lebar)',
      'Deficit RDL',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell'],
    description: 'Pola hip hinge dengan beban barbell terkontrol dengan fokus regangan eksentrik hamstrings.',
  },
  {
    id: 'standing_calf_raise',
    name: 'Calf Raise (Mesin / Beban)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Betis (Gastrocnemius & Soleus)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Standing Calf Raise / Smith / Dumbbell',
    isTimeBased: false,
    unit: 'pin / beban (kg)',
    defaultVariations: [
      'Standing Machine Calf Raise',
      'Standing Calf Raise Machine',
    ],
    supportedLoadTypes: [
      { value: 'machine_stack', label: 'Pin / Plat Mesin (kg)' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)' },
    ],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Latihan betis dengan rentang gerak penuh dan pause di puncak kontraksi.',
  },
  {
    id: 'machine_shoulder_press',
    name: 'Machine Shoulder Press',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu (Anterior & Medial Deltoid), Trisep',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Shoulder Press Terpandu',
    isTimeBased: false,
    unit: 'pin mesin (kg)',
    defaultVariations: [
      'Seated Machine Shoulder Press (Pin Stack)',
      'Plate-Loaded Iso-Lateral Shoulder Press',
      'Converging Neutral-Grip Shoulder Press',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Beban Pin / Plat Mesin (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Dorongan bahu vertikal berpandu pada mesin pin atau plat dengan stabilitas maksimal.',
  },
  {
    id: 'overhead_cable_triceps_extension',
    name: 'Overhead Cable Triceps Extension',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'triceps',
    targetMuscleGroup: 'Trisep (Long Head Stretch Optimal)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Kabel (Rope / Handle)',
    isTimeBased: false,
    unit: 'pin kabel (kg)',
    defaultVariations: [
      'Overhead Rope Cable Extension',
      'Single-Arm Overhead Cable Extension',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Tegangan konstan kabel melewati atas kepala untuk memaksimalkan regangan kepala panjang trisep.',
  },
  {
    id: 'assisted_pull_up',
    name: 'Assisted Pull-Up (Mesin Counterweight)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'back',
    targetMuscleGroup: 'Latissimus Dorsi, Punggung Atas, Bisep',
    equipmentType: 'assisted_machine',
    equipmentLabel: 'Mesin Assisted Chin/Dip',
    isTimeBased: false,
    measurementMode: 'assisted_load_reps',
    unit: 'counterweight bantuan (kg)',
    defaultVariations: [
      'Overhand Assisted Pull-Up Machine',
      'Neutral Grip Assisted Pull-Up Machine',
      'Assisted Chin-Up Machine',
    ],
    supportedLoadTypes: [{ value: 'bodyweight_plus_assist', label: 'Beban Bantuan Counterweight (kg)' }],
    defaultLoadType: 'bodyweight_plus_assist',
    requiresEquipment: ['gym_machine'],
    description: 'Mesin penopang berat badan yang terukur dalam kg agar progresi menuju pull-up penuh terjaga.',
  },
  {
    id: 'barbell_conventional_deadlift',
    name: 'Barbell Conventional Deadlift',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Seluruh Rantai Posterior (Glutes, Hamstrings, Erectors, Traps)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic (Dari Lantai)',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'Conventional Barbell Deadlift',
      'Sumo Barbell Deadlift',
      'Trap-Bar Deadlift',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total Barbel + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell'],
    description: 'Angkatan dead-stop dari lantai pembangun kekuatan maksimal rantai posterior tubuh dan pinggul.',
  },
  {
    id: 'cable_chest_fly',
    name: 'Cable Chest Fly',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'chest',
    targetMuscleGroup: 'Dada (Pectoralis Major — Tegangan Konstan)',
    equipmentType: 'cable',
    equipmentLabel: 'Cable Crossover / Dual Pulley',
    isTimeBased: false,
    unit: 'pin kabel (kg)',
    defaultVariations: [
      'Standing Cable Chest Fly (Pulley Tengah)',
      'High-to-Low Cable Fly (Fokus Dada Bawah)',
      'Low-to-High Cable Fly (Fokus Dada Atas)',
    ],
    supportedLoadTypes: [{ value: 'cable_stack', label: 'Beban Pin Kabel (kg)' }],
    defaultLoadType: 'cable_stack',
    requiresEquipment: ['cable_machine'],
    description: 'Isolasi otot dada dengan tegangan konstan kabel di sepanjang rentang gerak penuh.',
  },
  {
    id: 'reverse_pec_deck',
    name: 'Reverse Pec Deck / Machine Rear Delt Fly',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'shoulders',
    targetMuscleGroup: 'Bahu Belakang (Posterior Deltoid) & Rhomboids',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Reverse Pec Deck / Cable',
    isTimeBased: false,
    unit: 'pin mesin / kabel (kg)',
    defaultVariations: [
      'Machine Reverse Pec Deck Fly (Neutral Grip)',
      'Cable Rear Delt Reverse Fly',
      'Cable Face Pull (External Rotation)',
    ],
    supportedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Mesin (kg)' },
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)' },
    ],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Isolasi bahu belakang terpandu di gym untuk keseimbangan postur bahu tiga dimensi.',
  },
  {
    id: 'skull_crusher',
    name: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'triceps',
    targetMuscleGroup: 'Trisep (Long & Medial Head)',
    equipmentType: 'barbell',
    equipmentLabel: 'EZ-Bar / Barbell & Flat Bench',
    isTimeBased: false,
    unit: 'total barbell (kg)',
    defaultVariations: [
      'EZ-Bar Skull Crusher (Flat Bench)',
      'Incline EZ-Bar Skull Crusher',
      'Close-Grip EZ-Bar Lying Extension',
    ],
    supportedLoadTypes: [{ value: 'barbell_total', label: 'Total EZ-Bar / Barbell + Plat (kg)' }],
    defaultLoadType: 'barbell_total',
    requiresEquipment: ['barbell', 'bench'],
    description: 'Latihan isolasi trisep dengan regangan mekanis beban bebas pada bangku datar.',
  },
  {
    id: 'smith_machine_squat',
    name: 'Smith Machine Squat',
    category: 'gym_machine',
    categoryLabel: 'C. Gerakan Gym dan Mesin',
    subcategory: 'legs',
    targetMuscleGroup: 'Quadriceps & Gluteus Maximus (Terpandu)',
    equipmentType: 'machine',
    equipmentLabel: 'Smith Machine',
    isTimeBased: false,
    unit: 'total plat + bar smith (kg)',
    defaultVariations: [
      'Smith Machine Squat (Kaki Sedikit Maju Fokus Quads)',
      'Smith Machine Parallel Squat',
    ],
    supportedLoadTypes: [{ value: 'machine_stack', label: 'Total Beban Smith Machine (kg)' }],
    defaultLoadType: 'machine_stack',
    requiresEquipment: ['gym_machine'],
    description: 'Variasi squat dengan rel berpandu stabil untuk fokus maksimal pada quadriceps.',
  },
];

// --------------------------------------------------------------------------
// WARM-UP, ACTIVATION, MOBILITY & STRETCHING REGISTRY (DINONAKTIFKAN)
// Single Source of Truth STARTSET hanya mengakui tepat 65 gerakan resmi di
// ALL_CAPABILITY_EXERCISES. Tidak boleh ada gerakan di luar 65 gerakan resmi.
// --------------------------------------------------------------------------
export const WARMUP_MOBILITY_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = [];

export const WARMUP_MOBILITY_BY_ID: Record<string, ExerciseCapabilityDefinition> = {};

export const ALL_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = [
  ...BODYWEIGHT_CAPABILITY_EXERCISES,
  ...DUMBBELL_CAPABILITY_EXERCISES,
  ...GYM_MACHINE_CAPABILITY_EXERCISES,
];

export const MAIN_WORKOUT_CAPABILITY_EXERCISES: ExerciseCapabilityDefinition[] = ALL_CAPABILITY_EXERCISES;

export const CAPABILITY_BY_ID: Record<string, ExerciseCapabilityDefinition> = Object.fromEntries(
  ALL_CAPABILITY_EXERCISES.map((def) => [def.id, def])
);

const BODYWEIGHT_OPTIONAL_LOAD_IDS = new Set([
  'pull_up',
  'bodyweight_dips',
  'russian_twist',
  'weighted_crunch',
]);

/**
 * Resolves the canonical measurement mode of any capability definition so UI forms,
 * KPI cards, charts, and Registry sync never force `kg` onto bodyweight/duration drills.
 */
export function getCapabilityMeasurementMode(
  def?:
    | Pick<
        ExerciseCapabilityDefinition,
        'id' | 'category' | 'isTimeBased' | 'equipmentType' | 'measurementMode' | 'defaultLoadType'
      >
    | null
): CapabilityMeasurementMode {
  if (!def) return 'load_reps';
  if (def.measurementMode) return def.measurementMode;
  if (def.isTimeBased) return 'duration';
  if (
    def.equipmentType === 'assisted_machine' ||
    def.defaultLoadType === 'bodyweight_plus_assist' ||
    def.id === 'assisted_pull_up'
  ) {
    return 'assisted_load_reps';
  }
  if (def.category === 'bodyweight') {
    if (BODYWEIGHT_OPTIONAL_LOAD_IDS.has(def.id)) {
      return 'bodyweight_optional_load';
    }
    return 'reps';
  }
  return 'load_reps';
}

/**
 * Filter exercises by user equipment context
 */
export function getAvailableCapabilities(
  equipment: AvailableEquipment = 'bodyweight_only',
  options?: {
    hasDumbbells?: boolean;
    hasBench?: boolean;
    hasPullUpBarAccess?: boolean;
    hasBarbell?: boolean;
    hasCableMachine?: boolean;
    hasGymMachine?: boolean;
    specificEquipment?: SpecificEquipment[];
  }
): ExerciseCapabilityDefinition[] {
  const isFullGym = equipment === 'full_gym';
  const hasDumbbells =
    isFullGym ||
    (options?.hasDumbbells !== undefined
      ? Boolean(options.hasDumbbells || options?.specificEquipment?.includes('dumbbells'))
      : Boolean(
          equipment === 'home_dumbbells' ||
            options?.specificEquipment?.includes('dumbbells')
        ));
  const hasBarbell =
    isFullGym ||
    (options?.hasBarbell !== undefined
      ? Boolean(options.hasBarbell || options?.specificEquipment?.includes('barbell'))
      : Boolean(options?.specificEquipment?.includes('barbell')));
  const hasBench =
    isFullGym ||
    (options?.hasBench !== undefined
      ? Boolean(options.hasBench || options?.specificEquipment?.includes('bench'))
      : Boolean(options?.specificEquipment?.includes('bench')));
  const hasPullUpBar =
    isFullGym ||
    (options?.hasPullUpBarAccess !== undefined
      ? Boolean(options.hasPullUpBarAccess || options?.specificEquipment?.includes('pull_up_bar'))
      : Boolean(options?.specificEquipment?.includes('pull_up_bar')));
  const hasResistanceBands = Boolean(
    isFullGym ||
      equipment === 'resistance_bands' ||
      options?.specificEquipment?.includes('resistance_bands')
  );
  const hasCableMachine =
    isFullGym ||
    (options?.hasCableMachine !== undefined
      ? Boolean(options.hasCableMachine || options?.specificEquipment?.includes('cable_machine'))
      : Boolean(options?.specificEquipment?.includes('cable_machine')));
  const hasGymMachine =
    isFullGym ||
    (options?.hasGymMachine !== undefined
      ? Boolean(options.hasGymMachine || options?.specificEquipment?.includes('gym_machine'))
      : Boolean(options?.specificEquipment?.includes('gym_machine')));

  const hasTool = (req: SpecificEquipment): boolean => {
    switch (req) {
      case 'bodyweight':
      case 'mat':
        return true;
      case 'dumbbells':
        return hasDumbbells;
      case 'bench':
        return hasBench;
      case 'pull_up_bar':
        return hasPullUpBar;
      case 'resistance_bands':
        return hasResistanceBands;
      case 'barbell':
        return hasBarbell;
      case 'cable_machine':
        return hasCableMachine;
      case 'gym_machine':
        return hasGymMachine;
      default:
        return false;
    }
  };

  return ALL_CAPABILITY_EXERCISES.filter((ex) => {
    if (ex.requiresEquipment && ex.requiresEquipment.length > 0) {
      return ex.requiresEquipment.every((req) => hasTool(req));
    }

    if (ex.category === 'bodyweight') return true;
    if (ex.category === 'dumbbell') {
      return hasDumbbells;
    }
    if (ex.category === 'gym_machine') {
      if (equipment === 'full_gym') return true;
      if (ex.equipmentType === 'barbell') return hasBarbell;
      if (ex.equipmentType === 'cable') return hasCableMachine;
      return hasGymMachine;
    }

    return true;
  });
}
