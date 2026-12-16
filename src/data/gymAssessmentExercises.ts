import { AvailableEquipment, SpecificEquipment, DumbbellLoadType, ResistanceExerciseCategory, ResistanceEquipmentType } from '../types';
import { CAPABILITY_BY_ID } from './capabilitiesRegistry';

export interface GymAssessmentExerciseDefinition {
  id: string;
  capabilityExerciseId?: string;
  name: string;
  category: ResistanceExerciseCategory;
  categoryLabel: string;
  muscleGroup: string;
  equipmentType: ResistanceEquipmentType;
  equipmentLabel: string;
  defaultLoadType: DumbbellLoadType;
  allowedLoadTypes: { value: DumbbellLoadType; label: string; hint: string }[];
  hint: string;
  requiresGym: boolean;
  requiresEquipment?: SpecificEquipment[];
  isBodyweight?: boolean;
  isAssisted?: boolean;
}

export const GYM_ASSESSMENT_CATEGORIES: { id: ResistanceExerciseCategory; label: string; shortLabel: string }[] = [
  { id: 'chest', label: 'A. Dada (Chest)', shortLabel: 'Dada' },
  { id: 'shoulders', label: 'B. Bahu (Shoulders)', shortLabel: 'Bahu' },
  { id: 'triceps', label: 'C. Trisep (Triceps)', shortLabel: 'Trisep' },
  { id: 'back', label: 'D. Punggung (Back)', shortLabel: 'Punggung' },
  { id: 'biceps', label: 'E. Bisep (Biceps)', shortLabel: 'Bisep' },
  { id: 'legs', label: 'F. Kaki (Legs)', shortLabel: 'Kaki' },
];

const GYM_ASSESSMENT_EXERCISES_BASE: GymAssessmentExerciseDefinition[] = [
  // ================= A. DADA (CHEST) =================
  {
    id: 'barbell_bench_press',
    name: 'Barbell Bench Press',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada & Anterior Deltoid',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell & Bench',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Olympic bar (~20 kg) + total plat beban' },
    ],
    hint: 'Hitung berat barbel olympic (biasanya 20 kg) ditambah total plat beban di kedua sisi.',
    requiresGym: true,
    requiresEquipment: ['barbell', 'bench'],
  },
  {
    id: 'incline_bench_press',
    name: 'Incline Bench Press',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada Bagian Atas (Clavicular)',
    equipmentType: 'barbell',
    equipmentLabel: 'Incline Barbell & Bench',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Olympic bar (~20 kg) + total plat' },
    ],
    hint: 'Kemiringan bangku ~30-45 derajat. Total berat barbel + plat beban.',
    requiresGym: true,
    requiresEquipment: ['barbell', 'bench'],
  },
  {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Bench Press',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada & Trisep',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell & Bench',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell yang digenggam satu tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua dumbbell digabungkan' },
    ],
    hint: 'Masukkan berat satu dumbbell yang Anda gunakan saat menekan di atas bangku datar.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'machine_chest_press',
    name: 'Machine Chest Press',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada (Pectoralis Major)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Chest Press',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin / Plat Mesin (kg)', hint: 'Nomor pin atau tumpukan plat beban mesin' },
    ],
    hint: 'Catat beban pin tumpukan yang Anda pasang pada mesin chest press duduk.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'pec_deck_fly',
    name: 'Pec Deck / Machine Chest Fly',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Isolasi Dada',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Pec Deck / Fly',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Tumpukan Mesin (kg)', hint: 'Beban pin pada mesin pec deck' },
    ],
    hint: 'Fokus kontraksi dada dengan siku sedikit menekuk rileks.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'dumbbell_floor_fly',
    name: 'Dumbbell Chest Fly / Floor Fly',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada (Pectoralis Major)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell & Matras / Bench',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell per tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua tangan' },
    ],
    hint: 'Buka lengan membentuk busur lebar hingga terasa regangan dada yang aman.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },

  // ================= B. BAHU (SHOULDERS) =================
  {
    id: 'seated_shoulder_press',
    name: 'Seated Shoulder Press',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu (Anterior & Medial Deltoid)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell / Barbell Duduk',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell per tangan' },
      { value: 'barbell_total', label: 'Total Barbel (kg)', hint: 'Jika menggunakan barbell duduk' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua tangan' },
    ],
    hint: 'Press dari ketinggian dagu/telinga ke atas kepala secara terkontrol.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'machine_shoulder_press',
    name: 'Machine Shoulder Press',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu (Overhead Press Machine)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Shoulder Press',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Mesin (kg)', hint: 'Beban pin tumpukan mesin bahu' },
    ],
    hint: 'Gerakan dorong ke atas pada mesin bahu berpandu.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'dumbbell_shoulder_press',
    name: 'Dumbbell Shoulder Press',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu (Deltoid)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell di satu tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Total kedua tangan digabung' },
    ],
    hint: 'Beban kerja per dumbbell saat overhead press mandiri.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_lateral_raise',
    name: 'Dumbbell Lateral Raise',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu Samping (Lateral Deltoid)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell di satu tangan' },
    ],
    hint: 'Angkat lengan ke samping hingga setinggi bahu tanpa mengayunkan pinggang.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'cable_lateral_raise',
    name: 'Cable Lateral Raise',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu Samping (Lateral Deltoid)',
    equipmentType: 'cable',
    equipmentLabel: 'Kabel (Cable Crossover)',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Pin tumpukan kabel pulley rendah' },
    ],
    hint: 'Tegangan konstan sepanjang rentang gerak lateral raise.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'dumbbell_rear_delt_fly',
    name: 'Dumbbell Rear Delt Fly',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu Belakang (Posterior Deltoid)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell Ringan',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell di satu tangan' },
    ],
    hint: 'Condongkan tubuh ke depan dengan punggung netral, angkat dumbbell ke samping sejajar bahu belakang.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },

  // ================= C. TRISEP (TRICEPS) =================
  {
    id: 'cable_triceps_pushdown',
    name: 'Cable Triceps Pushdown',
    category: 'triceps',
    categoryLabel: 'C. Trisep (Triceps)',
    muscleGroup: 'Trisep (Lateral & Medial Head)',
    equipmentType: 'cable',
    equipmentLabel: 'Kabel (Straight Bar / Rope)',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Pin tumpukan mesin kabel atas' },
    ],
    hint: 'Kunci siku di samping tubuh, dorong pegangan ke bawah hingga trisep terkontraksi penuh.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'overhead_cable_triceps_extension',
    name: 'Overhead Cable Triceps Extension',
    category: 'triceps',
    categoryLabel: 'C. Trisep (Triceps)',
    muscleGroup: 'Trisep (Long Head Stretch)',
    equipmentType: 'cable',
    equipmentLabel: 'Kabel Tali (Rope)',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Pin tumpukan kabel overhead' },
    ],
    hint: 'Tarik tali melintasi atas kepala untuk peregangan optimal kepala panjang trisep.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'overhead_dumbbell_triceps_extension',
    name: 'Overhead Dumbbell Triceps Extension',
    category: 'triceps',
    categoryLabel: 'C. Trisep (Triceps)',
    muscleGroup: 'Trisep (Long Head)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban Dumbbell (kg)', hint: 'Berat 1 dumbbell yang dipegang dua tangan atau satu tangan' },
    ],
    hint: 'Beban 1 dumbbell saat ekstensi trisep melewati belakang kepala.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_triceps_kickback',
    name: 'Dumbbell Triceps Kickback',
    category: 'triceps',
    categoryLabel: 'C. Trisep (Triceps)',
    muscleGroup: 'Trisep (Lateral & Long Head)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell per tangan' },
    ],
    hint: 'Kunci lengan atas sejajar torso, luruskan siku ke belakang hingga trisep berkontraksi.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },

  // ================= D. PUNGGUNG (BACK) =================
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Punggung (Latissimus Dorsi)',
    equipmentType: 'cable',
    equipmentLabel: 'Mesin Lat Pulldown',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Tumpukan Mesin (kg)', hint: 'Beban pin pada alat lat pulldown' },
    ],
    hint: 'Tarik palang ke arah dada atas sambil membusungkan dada dan menarik belikat ke bawah.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'seated_cable_row',
    name: 'Seated Cable Row',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Punggung Tengah (Rhomboids & Lats)',
    equipmentType: 'cable',
    equipmentLabel: 'Kabel Duduk (Low Row)',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Beban pin tumpukan kabel low row' },
    ],
    hint: 'Duduk tegak, tarik pegangan ke arah pusar, rapatkan belikat di akhir gerakan.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'barbell_row',
    name: 'Barbell Row',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Punggung Atas, Tengah & Lats',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Olympic bar + plat beban total' },
    ],
    hint: 'Bungkukkan badan 45° dengan tulang belakang netral, tarik barbel ke arah perut bawah.',
    requiresGym: true,
    requiresEquipment: ['barbell'],
  },
  {
    id: 'one_arm_dumbbell_row',
    name: 'One-Arm Dumbbell Row',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Lats & Rhomboid Unilateral',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell & Tumpuan',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat dumbbell per tangan' },
    ],
    hint: 'Tumpu satu lutut dan tangan di bangku, tarik dumbbell ke arah kantong celana.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_pullover',
    name: 'Dumbbell Pullover',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Latissimus Dorsi & Serratus',
    equipmentType: 'dumbbell',
    equipmentLabel: '1 Dumbbell & Matras / Bench',
    defaultLoadType: 'total_both',
    allowedLoadTypes: [
      { value: 'total_both', label: 'Berat 1 Dumbbell (kg)', hint: 'Berat dumbbell yang dipegang dua tangan' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)', hint: 'Jika menggunakan 2 dumbbell paralel' },
    ],
    hint: 'Turunkan 1 dumbbell melewati atas kepala dengan siku sedikit menekuk hingga terasa regangan lats.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'chest_supported_row',
    name: 'Chest-Supported Row',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Punggung Tengah (Tanpa Beban Pinggang)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Row / Incline Bench',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin / Plat Mesin (kg)', hint: 'Beban mesin tumpuan dada' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)', hint: 'Jika tengkurap di incline bench' },
    ],
    hint: 'Dada bersandar stabil pada bantalan untuk melindungi pinggang bawah.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'pull_up',
    name: 'Pull-Up',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Lats & Biceps (Bodyweight)',
    equipmentType: 'bodyweight',
    equipmentLabel: 'Palang Pull-Up',
    defaultLoadType: 'bodyweight',
    allowedLoadTypes: [
      { value: 'bodyweight', label: 'Berat Tubuh Sendiri (Bodyweight)', hint: 'Repetisi bersih dengan beban tubuh' },
      { value: 'per_dumbbell', label: 'Beban Tambahan Weighted Belt (kg)', hint: 'Beban plat/dumbbell tambahan jika weighted' },
    ],
    hint: 'Tarik tubuh hingga dagu melampaui bar tanpa ayunan tubuh (kipping).',
    requiresGym: false,
    requiresEquipment: ['pull_up_bar'],
    isBodyweight: true,
  },
  {
    id: 'assisted_pull_up',
    name: 'Assisted Pull-Up',
    category: 'back',
    categoryLabel: 'D. Punggung (Back)',
    muscleGroup: 'Lats & Punggung (Bantuan Mesin)',
    equipmentType: 'assisted_machine',
    equipmentLabel: 'Mesin Assisted Chin/Dip',
    defaultLoadType: 'bodyweight_plus_assist',
    allowedLoadTypes: [
      { value: 'bodyweight_plus_assist', label: 'Beban Bantuan Counterweight (kg)', hint: 'Beban pin bantuan penopang lutut/kaki' },
    ],
    hint: 'Masukkan berat counterweight bantuan pada mesin (semakin besar angkanya, semakin ringan tarikannya).',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
    isAssisted: true,
  },

  // ================= E. BISEP (BICEPS) =================
  {
    id: 'barbell_ez_biceps_curl',
    name: 'Barbell / EZ-Bar Biceps Curl',
    category: 'biceps',
    categoryLabel: 'E. Bisep (Biceps)',
    muscleGroup: 'Bisep (Biceps Brachii)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell / EZ-Bar',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Berat barbel EZ/lurus + plat total' },
    ],
    hint: 'Berdiri tegak, tekuk siku mengangkat barbel ke dada tanpa mengayunkan bahu.',
    requiresGym: true,
    requiresEquipment: ['barbell'],
  },
  {
    id: 'dumbbell_biceps_curl',
    name: 'Dumbbell Biceps Curl',
    category: 'biceps',
    categoryLabel: 'E. Bisep (Biceps)',
    muscleGroup: 'Bisep (Supinated Curl)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell di satu tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua tangan' },
    ],
    hint: 'Putar pergelangan tangan menghadap ke atas (supinasi) saat menekuk siku.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'hammer_curl',
    name: 'Hammer Curl',
    category: 'biceps',
    categoryLabel: 'E. Bisep (Biceps)',
    muscleGroup: 'Brachialis & Lengan Bawah',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell per tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua tangan' },
    ],
    hint: 'Genggaman netral (telapak tangan saling berhadapan sepanjang gerakan).',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'preacher_curl',
    name: 'Preacher Curl',
    category: 'biceps',
    categoryLabel: 'E. Bisep (Biceps)',
    muscleGroup: 'Bisep (Isolasi Bangku Preacher)',
    equipmentType: 'machine',
    equipmentLabel: 'Preacher Bench / Mesin',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total EZ-Bar + Plat (kg)', hint: 'Jika menggunakan EZ-bar di bangku preacher' },
      { value: 'machine_stack', label: 'Beban Pin Mesin Preacher (kg)', hint: 'Jika menggunakan mesin preacher pin' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)', hint: 'Jika satu tangan dengan dumbbell' },
    ],
    hint: 'Lengan atas bersandar penuh pada bantalan miring untuk mengeliminasi momentum tubuh.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'cable_biceps_curl',
    name: 'Cable Biceps Curl',
    category: 'biceps',
    categoryLabel: 'E. Bisep (Biceps)',
    muscleGroup: 'Bisep (Tegangan Konstan Kabel)',
    equipmentType: 'cable',
    equipmentLabel: 'Kabel (Straight Bar / Handle)',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Beban pin pada pulley bawah' },
    ],
    hint: 'Tegangan beban terasa stabil sejak awal gerakan hingga puncak kontraksi.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },

  // ================= F. KAKI (LEGS) =================
  {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Paha Depan (Quads) & Bokong (Glutes)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell & Squat Rack',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Olympic bar (~20 kg) + total plat kiri & kanan' },
    ],
    hint: 'Barbel diletakkan di trapezius atas. Jongkok terkontrol hingga paha sejajar lantai.',
    requiresGym: true,
    requiresEquipment: ['barbell'],
  },
  {
    id: 'leg_press',
    name: 'Leg Press',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Quadriceps, Glutes & Hamstrings',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Leg Press 45°',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Total Beban Plat / Pin Mesin (kg)', hint: 'Total plat beban yang dimuat pada mesin leg press' },
    ],
    hint: 'Kaki selebar bahu di platform. Tekan tanpa mengunci lutut secara keras di titik atas.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'leg_extension',
    name: 'Leg Extension',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Isolasi Quadriceps',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Leg Extension',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Mesin (kg)', hint: 'Nomor pin tumpukan beban mesin' },
    ],
    hint: 'Duduk tegak, luruskan lutut mengangkat bantalan kaki hingga paha depan berkontraksi penuh.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'seated_leg_curl',
    name: 'Seated Leg Curl',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Isolasi Paha Belakang (Hamstrings)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Seated Leg Curl',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Mesin (kg)', hint: 'Nomor pin tumpukan beban mesin' },
    ],
    hint: 'Tekuk lutut menarik bantalan ke arah bawah bokong, tahan kontraksi 1 detik.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'romanian_deadlift',
    name: 'Romanian Deadlift',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Hamstrings & Glutes (Hip Hinge)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell / Dumbbell',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Beban (kg)', hint: 'Total berat barbel olympic + plat' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Jika menggunakan sepasang dumbbell' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Total kedua dumbbell' },
    ],
    hint: 'Dorong pinggul ke belakang dengan lutut sedikit tertekuk santai. Rasakan regangan pada hamstrings.',
    requiresGym: false,
    requiresEquipment: ['barbell'],
  },
  {
    id: 'standing_calf_raise',
    name: 'Standing Calf Raise',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Betis (Gastrocnemius & Soleus)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Betis / Dumbbell',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin / Plat Mesin (kg)', hint: 'Jika memakai mesin calf raise berdiri' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)', hint: 'Jika membawa dumbbell sambil jinjit' },
      { value: 'bodyweight', label: 'Berat Tubuh Sendiri (Bodyweight)', hint: 'Jika hanya menggunakan berat badan' },
    ],
    hint: 'Jinjit maksimal pada bola telapak kaki, tahan puncak kontraksi lalu turun perlahan.',
    requiresGym: false,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'dumbbell_goblet_squat',
    name: 'Dumbbell Goblet Squat',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Quadriceps & Glutes',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'total_both',
    allowedLoadTypes: [
      { value: 'total_both', label: 'Berat 1 Dumbbell yang Dipegang (kg)', hint: 'Berat dumbbell yang didekap di depan dada' },
    ],
    hint: 'Pegang 1 dumbbell vertikal di depan dada, turunkan pinggul terkontrol hingga paha sejajar lantai.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_romanian_deadlift',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Hamstrings & Glutes (Hip Hinge)',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell per tangan' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah berat kedua tangan digabungkan' },
    ],
    hint: 'Dorong pinggul ke belakang menjaga dumbbell tetap dekat dengan paha dan tulang belakang netral.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_sumo_deadlift',
    name: 'Dumbbell Sumo Deadlift',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Glutes, Adductors & Hamstrings',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Dumbbell',
    defaultLoadType: 'total_both',
    allowedLoadTypes: [
      { value: 'total_both', label: 'Total Beban Dumbbell (kg)', hint: 'Berat dumbbell yang diangkat di tengah kaki' },
      { value: 'per_dumbbell', label: 'Beban per Dumbbell (kg)', hint: 'Jika memakai dua dumbbell' },
    ],
    hint: 'Buka kaki lebar dengan ujung jari serong keluar, angkat beban sambil menjaga dada tegak.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'dumbbell_thruster',
    name: 'Dumbbell Thruster (Squat to Press)',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Quadriceps, Glutes, Bahu & Daya Tahan',
    equipmentType: 'dumbbell',
    equipmentLabel: 'Sepasang Dumbbell',
    defaultLoadType: 'per_dumbbell',
    allowedLoadTypes: [
      { value: 'per_dumbbell', label: 'Beban per Dumbbell / per Sisi (kg)', hint: 'Berat 1 dumbbell di masing-masing bahu' },
      { value: 'total_both', label: 'Total Kedua Dumbbell (kg)', hint: 'Jumlah kedua dumbbell digabungkan' },
    ],
    hint: 'Jongkok penuh dengan dumbbell di bahu lalu dorong eksplosif ke atas kepala saat berdiri.',
    requiresGym: false,
    requiresEquipment: ['dumbbells'],
  },
  {
    id: 'barbell_conventional_deadlift',
    name: 'Barbell Conventional Deadlift',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Posterior Chain (Glutes, Hamstrings, Erectors)',
    equipmentType: 'barbell',
    equipmentLabel: 'Barbell Olympic (Dari Lantai)',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total Barbel + Plat (kg)', hint: 'Olympic bar (~20 kg) + total plat kiri & kanan' },
    ],
    hint: 'Kunci punggung netral, dorong lantai dengan kaki hingga pinggul dan lutut terkunci tegak.',
    requiresGym: true,
    requiresEquipment: ['barbell'],
  },
  {
    id: 'cable_chest_fly',
    name: 'Cable Chest Fly',
    category: 'chest',
    categoryLabel: 'A. Dada (Chest)',
    muscleGroup: 'Dada (Pectoralis Major)',
    equipmentType: 'cable',
    equipmentLabel: 'Cable Crossover / Dual Pulley',
    defaultLoadType: 'cable_stack',
    allowedLoadTypes: [
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Beban pin per sisi atau tumpukan kabel' },
    ],
    hint: 'Pertahankan siku sedikit menekuk rileks dan satukan kedua handle di depan garis tengah dada.',
    requiresGym: true,
    requiresEquipment: ['cable_machine'],
  },
  {
    id: 'reverse_pec_deck',
    name: 'Reverse Pec Deck / Machine Rear Delt Fly',
    category: 'shoulders',
    categoryLabel: 'B. Bahu (Shoulders)',
    muscleGroup: 'Bahu Belakang (Posterior Deltoid)',
    equipmentType: 'machine',
    equipmentLabel: 'Mesin Reverse Pec Deck',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Beban Pin Mesin (kg)', hint: 'Pin tumpukan mesin reverse pec deck' },
      { value: 'cable_stack', label: 'Beban Pin Kabel (kg)', hint: 'Jika menggunakan kabel menyilang / face pull' },
    ],
    hint: 'Dada merapat bantalan, buka kedua lengan lurus ke samping belakang tanpa mengangkat bahu.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
  {
    id: 'skull_crusher',
    name: 'Skull Crusher (Lying EZ-Bar Triceps Extension)',
    category: 'triceps',
    categoryLabel: 'C. Trisep (Triceps)',
    muscleGroup: 'Trisep (Long & Medial Head)',
    equipmentType: 'barbell',
    equipmentLabel: 'EZ-Bar / Barbell & Flat Bench',
    defaultLoadType: 'barbell_total',
    allowedLoadTypes: [
      { value: 'barbell_total', label: 'Total EZ-Bar / Barbell + Plat (kg)', hint: 'Berat bar + total plat kedua sisi' },
    ],
    hint: 'Berbaring di bangku datar, kunci lengan atas tegak sedikit miring ke belakang dan tekuk siku terkontrol.',
    requiresGym: true,
    requiresEquipment: ['barbell', 'bench'],
  },
  {
    id: 'smith_machine_squat',
    name: 'Smith Machine Squat',
    category: 'legs',
    categoryLabel: 'F. Kaki (Legs)',
    muscleGroup: 'Quadriceps & Glutes',
    equipmentType: 'machine',
    equipmentLabel: 'Smith Machine',
    defaultLoadType: 'machine_stack',
    allowedLoadTypes: [
      { value: 'machine_stack', label: 'Total Beban Plat / Bar Smith (kg)', hint: 'Total plat yang dipasang + berat bar smith' },
    ],
    hint: 'Posisikan kaki sedikit di depan garis bar, turunkan pinggul hingga paha sejajar lantai.',
    requiresGym: true,
    requiresEquipment: ['gym_machine'],
  },
];

export const GYM_ASSESSMENT_EXERCISES: GymAssessmentExerciseDefinition[] = GYM_ASSESSMENT_EXERCISES_BASE.map((ex) => ({
  ...ex,
  capabilityExerciseId: CAPABILITY_BY_ID[ex.id] ? ex.id : ex.capabilityExerciseId,
}));

/**
 * Filter exercises strictly by user equipment access
 */
export function getAvailableGymExercises(
  equipment: AvailableEquipment = 'bodyweight_only',
  options?: {
    hasDumbbells?: boolean;
    hasBench?: boolean;
    hasPullUpBarAccess?: boolean;
    hasBarbell?: boolean;
    specificEquipment?: SpecificEquipment[];
  }
): GymAssessmentExerciseDefinition[] {
  const hasDumbbells = Boolean(options?.hasDumbbells || equipment === 'home_dumbbells' || equipment === 'full_gym');
  const hasBarbell = Boolean(options?.hasBarbell || equipment === 'full_gym' || options?.specificEquipment?.includes('barbell'));
  const hasBench = Boolean(options?.hasBench || equipment === 'full_gym' || options?.specificEquipment?.includes('bench'));
  const hasPullUpBar = Boolean(
    options?.hasPullUpBarAccess ||
    equipment === 'full_gym' ||
    options?.specificEquipment?.includes('pull_up_bar')
  );

  // If full gym, user has access to everything
  if (equipment === 'full_gym') {
    return GYM_ASSESSMENT_EXERCISES;
  }

  // Filter based on confirmed equipment
  return GYM_ASSESSMENT_EXERCISES.filter((ex) => {
    // If requires gym (machines, cables, assisted) and user does not have full_gym: exclude
    if (ex.requiresGym && ex.equipmentType !== 'dumbbell' && ex.equipmentType !== 'barbell' && ex.equipmentType !== 'bodyweight') {
      return false;
    }

    if (ex.equipmentType === 'barbell') {
      return hasBarbell;
    }

    if (ex.equipmentType === 'dumbbell') {
      if (!hasDumbbells) return false;
      if (ex.id === 'dumbbell_bench_press' && !hasBench && !equipment.includes('dumbbell')) {
        // Still allow if user has dumbbells (can be done floor press)
        return true;
      }
      return true;
    }

    if (ex.equipmentType === 'bodyweight') {
      if (ex.id === 'pull_up') return hasPullUpBar;
      return true;
    }

    return false;
  });
}

/**
 * Helper to format the load label in records display
 */
export function formatLoadDisplay(
  loadType: DumbbellLoadType,
  weightKg: number,
  reps?: number,
  sets?: number
): string {
  switch (loadType) {
    case 'per_dumbbell':
      return `${weightKg} kg (per dumbbell)`;
    case 'total_both':
      return `${weightKg} kg (total kedua dumbbell)`;
    case 'barbell_total':
      return `${weightKg} kg (total barbell)`;
    case 'machine_stack':
      return `${weightKg} kg (pin mesin)`;
    case 'cable_stack':
      return `${weightKg} kg (pin kabel)`;
    case 'bodyweight_plus_assist':
      return `Bantuan ${weightKg} kg (counterweight)`;
    case 'bodyweight':
      return reps ? `Bodyweight (${reps} reps)` : 'Bodyweight';
    default:
      return `${weightKg} kg`;
  }
}
