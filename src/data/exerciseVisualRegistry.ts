// -------------------------------------------------------------
// STARTSET Exercise Visual Demonstration Registry
// Defines the two sequential poses (Posisi Awal vs Posisi Gerakan)
// for every exercise across all programs in STARTSET.
// -------------------------------------------------------------

import {
  EXERCISE_IMAGE_REGISTRY,
  getExerciseImageFromRegistry,
} from './exerciseImageRegistry';
import {
  ExerciseVisualImageReference,
  ExerciseVisualLookupInput,
  isAssistedPullUpExercise,
  isBarbellBackSquatExercise,
  isBarbellBenchPressExercise,
  isBarbellConventionalDeadliftExercise,
  isBarbellEzBicepsCurlExercise,
  isBarbellRomanianDeadliftExercise,
  isBarbellRowExercise,
  isBodyweightSquatExercise,
  isCableBicepsCurlExercise,
  isCableChestFlyExercise,
  isCableLateralRaiseExercise,
  isCableTricepsPushdownExercise,
  isCalfRaiseMachineExercise,
  isChestSupportedRowExercise,
  isDumbbellBicepsCurlExercise,
  isDumbbellChestFlyExercise,
  isDumbbellChestPressExercise,
  isDumbbellGobletSquatExercise,
  isDumbbellLateralRaiseExercise,
  isDumbbellPulloverExercise,
  isDumbbellRearDeltFlyExercise,
  isDumbbellRomanianDeadliftExercise,
  isDumbbellShoulderPressExercise,
  isDumbbellSumoDeadliftExercise,
  isForearmPlankExercise,
  isForwardBodyweightLungeExercise,
  isGluteBridgeExercise,
  isHammerCurlExercise,
  isInclineBenchPressExercise,
  isInvertedRowExercise,
  isLatPulldownExercise,
  isLegExtensionExercise,
  isLegPressExercise,
  isMachineChestPressExercise,
  isMachinePreacherCurlExercise,
  isMachineShoulderPressExercise,
  isOneArmDumbbellRowExercise,
  isOverheadCableTricepsExtensionExercise,
  isOverheadDumbbellTricepsExtensionExercise,
  isParallelBarDipsExercise,
  isPecDeckFlyExercise,
  isPikePushUpExercise,
  isPullUpExercise,
  isPushUpExercise,
  isResistanceBandLatPulldownExercise,
  isReversePecDeckExercise,
  isSeatedCableRowExercise,
  isSeatedLegCurlExercise,
  isSingleLegRdlExercise,
  isSkullCrusherExercise,
  isSmithMachineSquatExercise,
} from './exerciseImageMatchers';

export * from './exerciseImageMatchers';

export type PoseFamily =
  | 'squat'
  | 'sumo_squat'
  | 'push_up'
  | 'knee_push_up'
  | 'wall_push_up'
  | 'overhead_press'
  | 'bent_row'
  | 'seated_band_row'
  | 'pull_up'
  | 'floor_lat_pull'
  | 'deadlift_hinge'
  | 'glute_bridge'
  | 'split_squat'
  | 'bicep_curl'
  | 'lateral_raise'
  | 'tricep_extension'
  | 'plank'
  | 'dead_bug'
  | 'bird_dog'
  | 'mountain_climber'
  | 'high_knees'
  | 'calf_raise';

export interface ExerciseVisualPose {
  stepNumber: 1 | 2;
  stepName: string;
  badgeLabel: string;
  bodyStance: string;
  jointAlignment: string;
  equipmentPlacement: string;
  coachingCue: string;
}

export const DUMBBELL_CHEST_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_bench_press'].imageUrl;
export const DUMBBELL_CHEST_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_bench_press'].imageAlt!;

export const BARBELL_BENCH_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['barbell_bench_press'].imageUrl;
export const BARBELL_BENCH_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['barbell_bench_press'].imageAlt!;

export const PEC_DECK_FLY_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['pec_deck_fly'].imageUrl;
export const PEC_DECK_FLY_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['pec_deck_fly'].imageAlt!;

export const MACHINE_CHEST_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['machine_chest_press'].imageUrl;
export const MACHINE_CHEST_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['machine_chest_press'].imageAlt!;

export const INCLINE_BENCH_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['incline_bench_press'].imageUrl;
export const INCLINE_BENCH_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['incline_bench_press'].imageAlt!;

export const CABLE_CHEST_FLY_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['cable_chest_fly'].imageUrl;
export const CABLE_CHEST_FLY_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['cable_chest_fly'].imageAlt!;

export const PUSH_UP_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['push_up'].imageUrl;
export const PUSH_UP_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['push_up'].imageAlt!;

export const DUMBBELL_LATERAL_RAISE_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_lateral_raise'].imageUrl;
export const DUMBBELL_LATERAL_RAISE_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_lateral_raise'].imageAlt!;

export const PULL_UP_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['pull_up'].imageUrl;
export const PULL_UP_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['pull_up'].imageAlt!;

export const BODYWEIGHT_SQUAT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['bodyweight_squat'].imageUrl;
export const BODYWEIGHT_SQUAT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['bodyweight_squat'].imageAlt!;

export const MACHINE_SHOULDER_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['machine_shoulder_press'].imageUrl;
export const MACHINE_SHOULDER_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['machine_shoulder_press'].imageAlt!;

export const CABLE_TRICEPS_PUSHDOWN_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['cable_triceps_pushdown'].imageUrl;
export const CABLE_TRICEPS_PUSHDOWN_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['cable_triceps_pushdown'].imageAlt!;

export const OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['overhead_cable_triceps_extension'].imageUrl;
export const OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['overhead_cable_triceps_extension'].imageAlt!;

export const FOREARM_PLANK_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['plank'].imageUrl;
export const FOREARM_PLANK_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['plank'].imageAlt!;

export const DUMBBELL_BICEPS_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_biceps_curl'].imageUrl;
export const DUMBBELL_BICEPS_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_biceps_curl'].imageAlt!;

export const HAMMER_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['hammer_curl'].imageUrl;
export const HAMMER_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['hammer_curl'].imageAlt!;

export const MACHINE_PREACHER_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['preacher_curl'].imageUrl;
export const MACHINE_PREACHER_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['preacher_curl'].imageAlt!;

export const PIKE_PUSH_UP_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['pike_push_up'].imageUrl;
export const PIKE_PUSH_UP_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['pike_push_up'].imageAlt!;

export const GLUTE_BRIDGE_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['glute_bridge'].imageUrl;
export const GLUTE_BRIDGE_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['glute_bridge'].imageAlt!;

export const PARALLEL_BAR_DIPS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['bodyweight_dips'].imageUrl;
export const PARALLEL_BAR_DIPS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['bodyweight_dips'].imageAlt!;

export const FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['bodyweight_lunge'].imageUrl;
export const FORWARD_BODYWEIGHT_LUNGE_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['bodyweight_lunge'].imageAlt!;

export const INVERTED_ROW_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['inverted_row'].imageUrl;
export const INVERTED_ROW_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['inverted_row'].imageAlt!;

export const ONE_ARM_DUMBBELL_ROW_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['one_arm_dumbbell_row'].imageUrl;
export const ONE_ARM_DUMBBELL_ROW_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['one_arm_dumbbell_row'].imageAlt!;

export const BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['barbell_conventional_deadlift'].imageUrl;
export const BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['barbell_conventional_deadlift'].imageAlt!;

export const DUMBBELL_SHOULDER_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_shoulder_press'].imageUrl;
export const DUMBBELL_SHOULDER_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_shoulder_press'].imageAlt!;

export const ASSISTED_PULL_UP_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['assisted_pull_up'].imageUrl;
export const ASSISTED_PULL_UP_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['assisted_pull_up'].imageAlt!;

export const SKULL_CRUSHER_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['skull_crusher'].imageUrl;
export const SKULL_CRUSHER_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['skull_crusher'].imageAlt!;

export const SINGLE_LEG_RDL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['bodyweight_rdl_hinge'].imageUrl;
export const SINGLE_LEG_RDL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['bodyweight_rdl_hinge'].imageAlt!;

export const CABLE_LATERAL_RAISE_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['cable_lateral_raise'].imageUrl;
export const CABLE_LATERAL_RAISE_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['cable_lateral_raise'].imageAlt!;

export const REVERSE_PEC_DECK_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['reverse_pec_deck'].imageUrl;
export const REVERSE_PEC_DECK_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['reverse_pec_deck'].imageAlt!;

export const STANDING_CALF_RAISE_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['standing_calf_raise'].imageUrl;
export const STANDING_CALF_RAISE_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['standing_calf_raise'].imageAlt!;

export const SMITH_MACHINE_SQUAT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['smith_machine_squat'].imageUrl;
export const SMITH_MACHINE_SQUAT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['smith_machine_squat'].imageAlt!;

export const BARBELL_RDL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['romanian_deadlift'].imageUrl;
export const BARBELL_RDL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['romanian_deadlift'].imageAlt!;

export const SEATED_LEG_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['seated_leg_curl'].imageUrl;
export const SEATED_LEG_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['seated_leg_curl'].imageAlt!;

export const LEG_PRESS_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['leg_press'].imageUrl;
export const LEG_PRESS_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['leg_press'].imageAlt!;

export const LAT_PULLDOWN_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['lat_pulldown'].imageUrl;
export const LAT_PULLDOWN_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['lat_pulldown'].imageAlt!;

export const LEG_EXTENSION_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['leg_extension'].imageUrl;
export const LEG_EXTENSION_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['leg_extension'].imageAlt!;

export const BARBELL_EZ_BICEPS_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['barbell_ez_biceps_curl'].imageUrl;
export const BARBELL_EZ_BICEPS_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['barbell_ez_biceps_curl'].imageAlt!;

export const CABLE_BICEPS_CURL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['cable_biceps_curl'].imageUrl;
export const CABLE_BICEPS_CURL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['cable_biceps_curl'].imageAlt!;

export const BARBELL_ROW_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['barbell_row'].imageUrl;
export const BARBELL_ROW_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['barbell_row'].imageAlt!;

export const SEATED_CABLE_ROW_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['seated_cable_row'].imageUrl;
export const SEATED_CABLE_ROW_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['seated_cable_row'].imageAlt!;

export const CHEST_SUPPORTED_ROW_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['chest_supported_row'].imageUrl;
export const CHEST_SUPPORTED_ROW_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['chest_supported_row'].imageAlt!;

export const BARBELL_BACK_SQUAT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['barbell_back_squat'].imageUrl;
export const BARBELL_BACK_SQUAT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['barbell_back_squat'].imageAlt!;

export const DUMBBELL_CHEST_FLY_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_floor_fly'].imageUrl;
export const DUMBBELL_CHEST_FLY_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_floor_fly'].imageAlt!;

export const DUMBBELL_GOBLET_SQUAT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_goblet_squat'].imageUrl;
export const DUMBBELL_GOBLET_SQUAT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_goblet_squat'].imageAlt!;

export const DUMBBELL_RDL_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_romanian_deadlift'].imageUrl;
export const DUMBBELL_RDL_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_romanian_deadlift'].imageAlt!;

export const OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['overhead_dumbbell_triceps_extension'].imageUrl;
export const OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['overhead_dumbbell_triceps_extension'].imageAlt!;

export const DUMBBELL_REAR_DELT_FLY_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_rear_delt_fly'].imageUrl;
export const DUMBBELL_REAR_DELT_FLY_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_rear_delt_fly'].imageAlt!;

export const DUMBBELL_PULLOVER_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_pullover'].imageUrl;
export const DUMBBELL_PULLOVER_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_pullover'].imageAlt!;

export const DUMBBELL_SUMO_DEADLIFT_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['dumbbell_sumo_deadlift'].imageUrl;
export const DUMBBELL_SUMO_DEADLIFT_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['dumbbell_sumo_deadlift'].imageAlt!;

export const RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL =
  EXERCISE_IMAGE_REGISTRY['resistance_band_lat_pulldown'].imageUrl;
export const RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_ALT =
  EXERCISE_IMAGE_REGISTRY['resistance_band_lat_pulldown'].imageAlt!;

export interface ExerciseVisualItem {
  id: string;
  exerciseName: string;
  poseFamily: PoseFamily;
  equipment: 'bodyweight' | 'dumbbells' | 'resistance_band' | 'pull_up_bar' | 'mat' | 'barbell' | 'cable' | 'machine';
  targetMuscle: string;
  primaryMuscleFocus: 'chest' | 'back' | 'shoulders' | 'arms' | 'quads' | 'glutes_hamstrings' | 'core' | 'calves';
  imageUrl?: string;
  imageAlt?: string;
  step1: ExerciseVisualPose; // Posisi Awal
  step2: ExerciseVisualPose; // Posisi Gerakan / Kontraksi
}

export const EXERCISE_VISUAL_REGISTRY: Record<string, ExerciseVisualItem> = {
  // SQUATS
  'squat-bodyweight': {
    id: 'squat-bodyweight',
    exerciseName: 'Bodyweight Squat Terkontrol di Lantai',
    poseFamily: 'squat',
    equipment: 'bodyweight',
    targetMuscle: 'Quadriceps, Glutes',
    primaryMuscleFocus: 'quads',
    imageUrl: BODYWEIGHT_SQUAT_IMAGE_URL,
    imageAlt: BODYWEIGHT_SQUAT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Starting Stance)',
      badgeLabel: '1. Berdiri Siap',
      bodyStance: 'Berdiri tegak dengan kaki dibuka selebar bahu, jari kaki sedikit menyerong keluar (15–30°).',
      jointAlignment: 'Dada dibusungkan tegap, tulang belakang netral, kedua lengan ditekuk santai di depan dada.',
      equipmentPlacement: 'Tanpa alat, bertumpu stabil di atas matras atau lantai rata.',
      coachingCue: 'Tarik napas dalam, kencangkan perut, dan distribusikan berat badan merata di seluruh telapak kaki.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Bottom Depth)',
      badgeLabel: '2. Turun Terkontrol',
      bodyStance: 'Pinggul didorong ke belakang dan lutut ditekuk hingga paha sejajar lantai (sudut ~90°).',
      jointAlignment: 'Lutut stabil sejajar arah jari kaki (tidak goyang ke dalam), dada tetap tegap, tumit tidak terangkat.',
      equipmentPlacement: 'Posisi seimbang tanpa memantul di titik terendah.',
      coachingCue: 'Hembuskan napas sambil menekan tumit ke lantai untuk mendorong tubuh kembali ke posisi awal.',
    },
  },

  'squat-variant': {
    id: 'squat-variant',
    exerciseName: 'Variasi Squat (Goblet / Barbell Back Squat / Smith / Single-Leg)',
    poseFamily: 'squat',
    equipment: 'bodyweight',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors',
    primaryMuscleFocus: 'quads',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Stance & Load Setup)',
      badgeLabel: '1. Posisi Siap & Kunci Core',
      bodyStance: 'Atur pijakan selebar bahu dengan jari kaki sedikit menyerong keluar sesuai variasi beban (barbell, dumbbell goblet, smith, atau single-leg).',
      jointAlignment: 'Dada tegap, tulang belakang netral, otot inti terkunci sebelum memulai fleksi pinggul dan lutut.',
      equipmentPlacement: 'Beban atau tumpuan berada stabil di atas pusat gravitasi kaki.',
      coachingCue: 'Tarik napas ke diafragma (bracing) dan jaga keseimbangan telapak kaki penuh.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Parallel Depth & Drive)',
      badgeLabel: '2. Turun Paralel & Dorong Naik',
      bodyStance: 'Turunkan pinggul terkontrol hingga paha sejajar lantai sambil menjaga lutut segaris arah jari kaki.',
      jointAlignment: 'Tumit tetap menapak kuat dan torso stabil tanpa membulatkan punggung bawah.',
      equipmentPlacement: 'Kendalikan fase turun 2–3 detik sebelum mendorong kuat kembali berdiri.',
      coachingCue: 'Tekan lantai melalui pertengahan kaki hingga tumit saat kembali ke posisi awal.',
    },
  },

  'squat-sumo': {
    id: 'squat-sumo',
    exerciseName: 'Sumo Squat di Lantai',
    poseFamily: 'sumo_squat',
    equipment: 'bodyweight',
    targetMuscle: 'Paha Dalam (Adductors) & Bokong',
    primaryMuscleFocus: 'glutes_hamstrings',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Wide Stance)',
      badgeLabel: '1. Kaki Melebar',
      bodyStance: 'Buka kaki lebih lebar dari bahu (kira-kira 1.5x lebar bahu) dengan jari kaki mengarah keluar 45°.',
      jointAlignment: 'Torso tegak lurus, pandangan lurus ke depan, tangan di depan dada.',
      equipmentPlacement: 'Lantai rata tanpa alat tambahan.',
      coachingCue: 'Pastikan pijakan kuat dan stabil sebelum memulai gerakan penurunan pinggul.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Deep Adductor Stretch)',
      badgeLabel: '2. Pinggul Rendah',
      bodyStance: 'Turunkan pinggul secara vertikal ke bawah, rasakan regangan aktif pada otot paha bagian dalam.',
      jointAlignment: 'Lutut terbuka lebar mengikuti arah jari kaki, punggung tetap lurus tanpa condong berlebihan ke depan.',
      equipmentPlacement: 'Titik terendah dengan kontrol otot penuh.',
      coachingCue: 'Jepit otot bokong di puncak gerakan saat kembali berdiri tegak.',
    },
  },

  'smith-machine-squat': {
    id: 'smith-machine-squat',
    exerciseName: 'Smith Machine Squat',
    poseFamily: 'squat',
    equipment: 'machine',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors',
    primaryMuscleFocus: 'quads',
    imageUrl: SMITH_MACHINE_SQUAT_IMAGE_URL,
    imageAlt: SMITH_MACHINE_SQUAT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Stabil di Rel Smith Machine)',
      badgeLabel: '1. Sandar Bar & Pijakan Sedikit Maju',
      bodyStance: 'Berdiri tegak di dalam rangka Smith Machine dengan bar tertopang di otot punggung atas (traps), kaki selebar bahu dan telapak kaki diposisikan sedikit di depan garis bar.',
      jointAlignment: 'Dada dibusungkan tegap, tulang belakang netral, perut terkunci (bracing), dan jari kaki sedikit mengarah keluar.',
      equipmentPlacement: 'Genggam bar Smith Machine erat, putar pergelangan tangan untuk melepas pengait pengaman rel sebelum turun.',
      coachingCue: 'Tarik napas dalam dan jaga pijakan tetap penuh di seluruh telapak kaki sebelum menekuk lutut.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Turun Paralel Terpandu)',
      badgeLabel: '2. Turun Terkontrol & Dorong Tumit',
      bodyStance: 'Tekuk lutut dan pinggul secara terkontrol mengikuti jalur rel vertikal hingga paha sejajar lantai (~90°).',
      jointAlignment: 'Lutut stabil sejajar arah jari kaki tanpa goyang ke dalam, torso tetap tegap, dan tumit menapak kuat.',
      equipmentPlacement: 'Berhenti terkendali di titik bawah lalu dorong tumit kuat ke lantai mengikuti rel naik ke posisi awal.',
      coachingCue: 'Hembuskan napas saat mendorong naik dengan kontraksi penuh otot kuadrisep dan bokong.',
    },
  },

  'barbell-back-squat': {
    id: 'barbell-back-squat',
    exerciseName: 'Barbell Back Squat',
    poseFamily: 'squat',
    equipment: 'barbell',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors, Core',
    primaryMuscleFocus: 'quads',
    imageUrl: BARBELL_BACK_SQUAT_IMAGE_URL,
    imageAlt: BARBELL_BACK_SQUAT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Tegak dengan Barbell di Punggung Atas)',
      badgeLabel: '1. Rack Setup & Bracing',
      bodyStance:
        'Berdiri tegak di depan squat rack dengan kaki selebar bahu dan jari kaki sedikit menyerong keluar (15–30°), menapak penuh dan stabil di lantai.',
      jointAlignment:
        'Letakkan barbell mantap di atas punggung atas (trapezius), dada tegap, siku mengarah ke bawah-belakang, dan tulang belakang netral.',
      equipmentPlacement:
        'Genggam barbell simetris lebih lebar dari bahu dengan beban seimbang di atas pertengahan telapak kaki.',
      coachingCue:
        'Tarik napas dalam ke diafragma (bracing) dan kunci otot inti sebelum memulai gerakan turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Squat Paralel Terkontrol)',
      badgeLabel: '2. Turun Paralel & Dorong Naik',
      bodyStance:
        'Dorong pinggul ke belakang dan tekuk lutut bersamaan secara terkontrol hingga lipatan paha sejajar dengan lutut (~90° atau paralel).',
      jointAlignment:
        'Lutut tetap sejajar arah jari kaki tanpa goyang ke dalam, dada tetap tegap tidak roboh ke depan, dan tumit menempel penuh di lantai.',
      equipmentPlacement:
        'Pertahankan jalur gerak barbell lurus vertikal di atas bagian tengah kaki selama fase turun dan naik.',
      coachingCue:
        'Dorong lantai kuat melalui seluruh telapak kaki hingga kembali berdiri tegak, lalu hembuskan napas di bagian atas.',
    },
  },

  // PUSH-UPS
  'pushup-standard': {
    id: 'pushup-standard',
    exerciseName: 'Standard Full Push-Up di Lantai',
    poseFamily: 'push_up',
    equipment: 'bodyweight',
    targetMuscle: 'Dada (Pectoralis), Bahu Depan, Triceps',
    primaryMuscleFocus: 'chest',
    imageUrl: PUSH_UP_IMAGE_URL,
    imageAlt: PUSH_UP_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (High Plank Setup)',
      badgeLabel: '1. Plank Lurus',
      bodyStance: 'Posisi plank penuh bertumpu pada telapak tangan dan ujung jari kaki. Tubuh lurus dari kepala hingga tumit.',
      jointAlignment: 'Telapak tangan tepat di bawah bahu atau sedikit lebih lebar. Otot perut dan bokong dikunci rapat.',
      equipmentPlacement: 'Matras rata yang tidak licin.',
      coachingCue: 'Jangan biarkan pinggul merosot ke bawah atau mencuat ke atas. Jaga leher dalam posisi netral.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Bottom Chest Hover)',
      badgeLabel: '2. Dada Menyentuh Lantai',
      bodyStance: 'Tekuk siku terkontrol hingga dada melayang 2–3 cm di atas lantai.',
      jointAlignment: 'Siku membentuk sudut panah ~45° terhadap torso (hindari membuka siku 90° melebar ke samping).',
      equipmentPlacement: 'Pusat beban stabil di telapak tangan.',
      coachingCue: 'Dorong lantai menjauh dengan kuat sambil menghembuskan napas hingga lengan kembali lurus.',
    },
  },

  'pushup-knee': {
    id: 'pushup-knee',
    exerciseName: 'Knee Push-Up di Matras',
    poseFamily: 'knee_push_up',
    equipment: 'bodyweight',
    targetMuscle: 'Dada & Lengan (Low Joint Pressure)',
    primaryMuscleFocus: 'chest',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Knee Plank Support)',
      badgeLabel: '1. Tumpuan Lutut',
      bodyStance: 'Bertumpu pada kedua lutut di atas matras empuk, tubuh membentuk garis lurus dari lutut ke kepala.',
      jointAlignment: 'Kedua tangan lurus selebar bahu, jari tangan mencengkeram matras, perut dikunci.',
      equipmentPlacement: 'Matras tebal melindungi tempurung lutut.',
      coachingCue: 'Jaga garis lurus dari paha hingga leher, jangan menekuk pinggul ke belakang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Descent)',
      badgeLabel: '2. Turun Aman',
      bodyStance: 'Turunkan dada perlahan menuju matras dengan kontrol penuh otot dada dan triceps.',
      jointAlignment: 'Siku ditekuk 45°, bahu rileks jauh dari daun telinga.',
      equipmentPlacement: 'Dada mendekati matras dengan lembut tanpa membentur.',
      coachingCue: 'Dorong tubuh naik dengan tenaga otot dada, pertahankan tulang belakang tetap stabil.',
    },
  },

  'pushup-wall': {
    id: 'pushup-wall',
    exerciseName: 'Incline Wall Push-Up',
    poseFamily: 'wall_push_up',
    equipment: 'bodyweight',
    targetMuscle: 'Dada, Bahu, Sendi Ramah Beban Rendah',
    primaryMuscleFocus: 'chest',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Standing Wall Incline)',
      badgeLabel: '1. Berdiri Miring',
      bodyStance: 'Berdiri sekitar satu langkah dari dinding, letakkan telapak tangan di dinding setinggi bahu.',
      jointAlignment: 'Lengan lurus, tubuh lurus miring seperti papan selancar, tumit sedikit terangkat.',
      equipmentPlacement: 'Dinding kokoh yang bersih.',
      coachingCue: 'Tumpuan ramah pergelangan tangan dan sendi bahu untuk rehabilitasi atau pemula.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Wall Press)',
      badgeLabel: '2. Dekati Dinding',
      bodyStance: 'Tekuk siku dan dekatkan dada ke dinding secara perlahan.',
      jointAlignment: 'Siku ditekuk 45 derajat, tubuh tetap dalam satu garis lurus.',
      equipmentPlacement: 'Dada mendekati dinding hingga terasa kontraksi ringan di dada.',
      coachingCue: 'Dorong dinding menjauh kembali ke posisi awal.',
    },
  },

  'pushup-variant': {
    id: 'pushup-variant',
    exerciseName: 'Variasi Push-Up Terarah (Decline / Diamond / Archer / Neutral)',
    poseFamily: 'push_up',
    equipment: 'bodyweight',
    targetMuscle: 'Dada, Bahu Depan, Triceps, Core',
    primaryMuscleFocus: 'chest',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Aligned Plank Variation)',
      badgeLabel: '1. Kunci Postur Inti',
      bodyStance: 'Atur posisi tangan dan kaki sesuai variasi target (elevasi kaki, close-grip diamond, atau wide archer) dengan tubuh lurus stabil.',
      jointAlignment: 'Otot perut dan bokong dikunci aktif, bahu turun stabil menjauhi telinga.',
      equipmentPlacement: 'Matras rata atau balok elevasi stabil tanpa goyangan.',
      coachingCue: 'Pertahankan tulang belakang netral sepanjang repetisi tanpa menurunkan pinggul.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Press)',
      badgeLabel: '2. Turun Terkontrol & Dorong',
      bodyStance: 'Turunkan dada secara terkendali menuju lantai sambil menjaga sudut siku aman dan stabil.',
      jointAlignment: 'Kontrol fase turun 2–3 detik sebelum mendorong kuat kembali ke posisi puncak.',
      equipmentPlacement: 'Tumpuan telapak tangan seimbang dan aman untuk pergelangan tangan.',
      coachingCue: 'Hembuskan napas saat mendorong naik hingga siku hampir lurus tanpa mengunci sendi keras.',
    },
  },

  // OVERHEAD PRESS
  'overhead-press-db': {
    id: 'overhead-press-db',
    exerciseName: 'Standing Dumbbell Overhead Press',
    poseFamily: 'overhead_press',
    equipment: 'dumbbells',
    targetMuscle: 'Bahu (Deltoid Depan & Samping), Triceps',
    primaryMuscleFocus: 'shoulders',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Shoulder Level Rack)',
      badgeLabel: '1. Dumbbell di Bahu',
      bodyStance: 'Berdiri tegak dengan kaki dibuka selebar pinggul, pegang sepasang dumbbell setinggi daun telinga/bahu.',
      jointAlignment: 'Siku ditekuk tepat di bawah pergelangan tangan, dada tegap, otot inti terkunci kuat.',
      equipmentPlacement: 'Sepasang dumbbell digenggam kuat dengan telapak tangan menghadap ke depan atau semi-netral.',
      coachingCue: 'Kencangkan otot pantat dan perut agar punggung bawah tidak melengkung ke belakang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Lockout Overhead)',
      badgeLabel: '2. Dorong Vertikal',
      bodyStance: 'Dorong dumbbell lurus ke atas hingga kedua lengan terentang di atas kepala.',
      jointAlignment: 'Dumbbell sejajar di atas bahu dan telinga, kepala netral (bukan mendongak), siku tidak mengunci paksa.',
      equipmentPlacement: 'Beban seimbang tepat di atas pusat gravitasi tubuh.',
      coachingCue: 'Turunkan kembali secara perlahan dalam tempo 2–3 detik ke posisi awal setinggi bahu.',
    },
  },

  'dumbbell-shoulder-press': {
    id: 'dumbbell-shoulder-press',
    exerciseName: 'Dumbbell Shoulder Press',
    poseFamily: 'overhead_press',
    equipment: 'dumbbells',
    targetMuscle: 'Anterior & Lateral Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'shoulders',
    imageUrl: DUMBBELL_SHOULDER_PRESS_IMAGE_URL,
    imageAlt: DUMBBELL_SHOULDER_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dumbbell Setinggi Bahu / Telinga)',
      badgeLabel: '1. Dumbbell di Sisi Bahu',
      bodyStance: 'Berdiri tegak selebar bahu atau duduk tegak di bangku dengan dada terangkat, otot inti terkunci, dan kedua telapak kaki menapak stabil.',
      jointAlignment: 'Pegang sepasang dumbbell setinggi telinga/bahu dengan siku tepat di bawah pergelangan tangan serta punggung bawah netral.',
      equipmentPlacement: 'Sepasang dumbbell sejajar di kedua sisi bahu dengan genggaman kuat dan pergelangan tangan lurus.',
      coachingCue: 'Kencangkan perut dan glutes agar tulang belakang tidak melengkung saat mulai mendorong.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Dorong Vertikal ke Atas Kepala)',
      badgeLabel: '2. Dorong ke Atas Kepala',
      bodyStance: 'Dorong kedua dumbbell vertikal ke atas secara simetris hingga kedua lengan hampir lurus di atas bahu tanpa membenturkan kedua dumbbell.',
      jointAlignment: 'Pertahankan kepala netral, bahu tidak terangkat berlebihan ke telinga, dan hindari mengunci siku terlalu keras di puncak.',
      equipmentPlacement: 'Dumbbell berada seimbang tepat di atas garis bahu dan pusat gravitasi tubuh.',
      coachingCue: 'Hembuskan napas saat mendorong naik, lalu turunkan perlahan dalam 2–3 detik kembali setinggi bahu.',
    },
  },

  'machine-shoulder-press': {
    id: 'machine-shoulder-press',
    exerciseName: 'Machine Shoulder Press',
    poseFamily: 'overhead_press',
    equipment: 'machine',
    targetMuscle: 'Anterior & Lateral Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'shoulders',
    imageUrl: MACHINE_SHOULDER_PRESS_IMAGE_URL,
    imageAlt: MACHINE_SHOULDER_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Seated Machine Rack)',
      badgeLabel: '1. Duduk & Handle Setinggi Bahu',
      bodyStance: 'Duduk tegak menyandarkan punggung dan kepala penuh di bantalan kursi, kedua kaki menapak stabil di lantai.',
      jointAlignment: 'Pegang kedua handle mesin setinggi telinga/bahu dengan pergelangan tangan lurus sejajar lengan bawah dan siku di bawah handle.',
      equipmentPlacement: 'Atur ketinggian kursi mesin pin-stack sehingga handle tepat sejajar pertengahan bahu pada titik awal.',
      coachingCue: 'Kunci otot inti dan jaga tulang belikat tetap menempel stabil di sandaran sebelum mendorong.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Guided Overhead Lockout)',
      badgeLabel: '2. Dorong Vertikal Terpandu',
      bodyStance: 'Dorong kedua handle mesin ke atas mengikuti rel terpandu hingga kedua lengan terentang hampir lurus di atas bahu.',
      jointAlignment: 'Hindari mengunci sendi siku terlalu keras atau melengkungkan punggung bawah menjauh dari sandaran.',
      equipmentPlacement: 'Beban pin mesin terkontrol penuh sepanjang dorongan dan penurunan.',
      coachingCue: 'Hembuskan napas saat mendorong ke atas, lalu turunkan perlahan dalam tempo 2–3 detik kembali setinggi bahu.',
    },
  },

  'pike-push-up': {
    id: 'pike-push-up',
    exerciseName: 'Pike Push-Up (Bodyweight Overhead Press)',
    poseFamily: 'overhead_press',
    equipment: 'bodyweight',
    targetMuscle: 'Anterior Deltoid, Lateral Deltoid, Triceps Brachii, Upper Chest',
    primaryMuscleFocus: 'shoulders',
    imageUrl: PIKE_PUSH_UP_IMAGE_URL,
    imageAlt: PIKE_PUSH_UP_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Inverted-V Pike Setup)',
      badgeLabel: '1. Bentuk Huruf V Terbalik',
      bodyStance:
        'Bertumpu pada telapak tangan dan ujung kaki di lantai/matras, angkat pinggul tinggi ke atas hingga torso dan tungkai membentuk huruf V terbalik (sudut pike).',
      jointAlignment:
        'Kedua lengan lurus menopang bahu stabil, tulang belakang memanjang netral, pandangan mengarah ke jari kaki.',
      equipmentPlacement:
        'Telapak tangan menapak rata selebar bahu di atas matras atau lantai tidak licin.',
      coachingCue:
        'Tekan telapak tangan kuat ke lantai dan aktifkan otot inti sebelum mulai menekuk siku.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tripod Forehead Descent & Press)',
      badgeLabel: '2. Turun Segitiga & Dorong Naik',
      bodyStance:
        'Tekuk kedua siku sedikit mengarah ke belakang-samping (~45°) dan turunkan bagian atas kepala ke depan garis tangan membentuk titik puncak segitiga.',
      jointAlignment:
        'Pinggul tetap tinggi di udara sepanjang turun-naik; siku tidak melebar 90° ke luar.',
      equipmentPlacement:
        'Berhenti terkendali beberapa sentimeter sebelum puncak kepala menyentuh matras.',
      coachingCue:
        'Dorong lantai kuat dengan bahu dan trisep hingga lengan kembali lurus dalam posisi V terbalik.',
    },
  },

  // ROWS & HORIZONTAL PULL
  'bent-row-db': {
    id: 'bent-row-db',
    exerciseName: 'Dumbbell Bent-Over Row (Mandiri Tanpa Bench)',
    poseFamily: 'bent_row',
    equipment: 'dumbbells',
    targetMuscle: 'Punggung Atas (Lats, Rhomboids, Belikat)',
    primaryMuscleFocus: 'back',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Hinged Back Setup)',
      badgeLabel: '1. Engsel Pinggul',
      bodyStance: 'Dorong pinggul ke belakang, tekuk lutut sedikit, condongkan torso ke depan ~45° dengan punggung lurus netral.',
      jointAlignment: 'Lengan menggantung lurus ke bawah memegang dumbbell, pandangan santai ke lantai 1 meter di depan.',
      equipmentPlacement: 'Dumbbell di bawah bahu tanpa menyentuh lantai.',
      coachingCue: 'Jaga tulang punggung tetap panjang dan lurus, hindari membungkukkan bahu.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Scapular Squeeze)',
      badgeLabel: '2. Tarik ke Pinggul',
      bodyStance: 'Tarik kedua dumbbell ke arah samping pinggang dengan menggerakkan siku ke belakang dan ke atas.',
      jointAlignment: 'Jepit kedua tulang belikat rapat di puncak gerakan, siku tetap dekat dengan tubuh.',
      equipmentPlacement: 'Dumbbell sejajar dengan pinggang bawah.',
      coachingCue: 'Fokus menarik dengan otot punggung, bukan hanya membengkokkan pergelangan tangan.',
    },
  },

  'one-arm-dumbbell-row': {
    id: 'one-arm-dumbbell-row',
    exerciseName: 'One-Arm Dumbbell Row',
    poseFamily: 'bent_row',
    equipment: 'dumbbells',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Mid-Trapezius, Rear Deltoid, Biceps Brachii',
    primaryMuscleFocus: 'back',
    imageUrl: ONE_ARM_DUMBBELL_ROW_IMAGE_URL,
    imageAlt: ONE_ARM_DUMBBELL_ROW_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Tumpuan Satu Lutut & Tangan di Bangku)',
      badgeLabel: '1. Posisi Tumpuan & Lengan Lurus',
      bodyStance: 'Letakkan satu lutut dan tangan sisi yang sama bertumpu kokoh di atas bangku datar, kaki lainnya menapak stabil di lantai, dengan punggung rata sejajar lantai.',
      jointAlignment: 'Pegang satu dumbbell dengan tangan bebas menggantung lurus ke bawah, bahu rileks tidak berputar, dan tulang belakang netral.',
      equipmentPlacement: 'Dumbbell dipegang satu tangan di samping bangku sementara lutut dan telapak tangan penopang stabil di atas bench.',
      coachingCue: 'Kunci otot inti dan pertahankan pinggul tetap sejajar sebelum mulai menarik dumbbell.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Siku ke Pinggul)',
      badgeLabel: '2. Tarik ke Samping Pinggul',
      bodyStance: 'Tarik dumbbell ke atas menuju samping pinggul dengan mengarahkan siku rapat melewati torso tanpa memutar bahu atau pinggang.',
      jointAlignment: 'Rasakan kontraksi maksimal otot lats dan belikat di puncak gerakan selama 1 detik, lalu turunkan dumbbell perlahan terkontrol.',
      equipmentPlacement: 'Dumbbell sejajar pinggul bawah dengan siku tetap dekat sisi tubuh.',
      coachingCue: 'Bayangkan menarik dari siku ke arah saku celana belakang, bukan sekadar menekuk lengan.',
    },
  },

  'barbell-row': {
    id: 'barbell-row',
    exerciseName: 'Barbell Row (Bent-Over)',
    poseFamily: 'bent_row',
    equipment: 'barbell',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Trapezius, Rear Deltoid, Erector Spinae',
    primaryMuscleFocus: 'back',
    imageUrl: BARBELL_ROW_IMAGE_URL,
    imageAlt: BARBELL_ROW_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Bent-Over Barbell Hang)',
      badgeLabel: '1. Engsel Pinggul 45°',
      bodyStance:
        'Berdiri dengan kaki selebar bahu, dorong pinggul ke belakang dengan lutut sedikit tertekuk hingga torso condong ke depan sekitar 45° dan punggung tetap netral.',
      jointAlignment:
        'Genggam barbell selebar bahu dengan genggaman overhand atau underhand, lengan lurus ke bawah, dada tegap, dan tulang belakang sejajar netral.',
      equipmentPlacement:
        'Barbell menggantung stabil di depan lutut hingga tulang kering atas dengan ketegangan awal pada punggung atas dan core.',
      coachingCue:
        'Kunci perut dan jaga punggung rata sebelum memulai tarikan agar beban tidak bertumpu pada pinggang bawah.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Pull to Lower Abdomen)',
      badgeLabel: '2. Tarik Bar & Jepit Belikat',
      bodyStance:
        'Tarik barbell menuju perut bawah atau pusar dengan menggerakkan siku ke belakang rapat di samping torso sambil meremas kedua tulang belikat.',
      jointAlignment:
        'Sudut torso tetap stabil (tidak menegakkan badan atau memantul), bahu turun menjauhi telinga, dan pergelangan tangan tetap netral.',
      equipmentPlacement:
        'Tahan kontraksi puncak 1 detik di dekat perut bawah sebelum menurunkan barbell kembali ke posisi gantung dengan kontrol 2–3 detik.',
      coachingCue:
        'Hembuskan napas saat menarik bar dengan kekuatan punggung tengah dan lats, bukan mengayunkan pinggul.',
    },
  },

  'seated-cable-row': {
    id: 'seated-cable-row',
    exerciseName: 'Seated Cable Row',
    poseFamily: 'bent_row',
    equipment: 'cable',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Trapezius Tengah, Rear Deltoid',
    primaryMuscleFocus: 'back',
    imageUrl: SEATED_CABLE_ROW_IMAGE_URL,
    imageAlt: SEATED_CABLE_ROW_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Duduk Lengan Terentang & Kaki Bertumpu)',
      badgeLabel: '1. Rentangkan Lengan ke Depan',
      bodyStance:
        'Duduk tegak di bangku mesin low-row dengan kedua telapak kaki bertumpu mantap pada pijakan dan lutut sedikit tertekuk.',
      jointAlignment:
        'Genggam pegangan V-bar atau wide-grip dengan lengan terentang ke depan, dada tegap, bahu turun rileks, dan tulang belakang netral.',
      equipmentPlacement:
        'Kabel sejajar dengan perut tengah dalam kondisi tegang ringan sebelum tarikan dimulai.',
      coachingCue:
        'Biarkan tulang belikat meregang ke depan dengan kontrol tanpa membungkukkan punggung bawah.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Pegangan ke Perut)',
      badgeLabel: '2. Tarik & Jepit Belikat',
      bodyStance:
        'Tarik pegangan kabel ke arah perut bawah atau ulu hati dengan mengarahkan siku lurus ke belakang rapat di samping torso.',
      jointAlignment:
        'Tubuh tetap tegak stabil tanpa mengayunkan punggung ke belakang; jepit kedua tulang belikat bersamaan di puncak tarikan.',
      equipmentPlacement:
        'Pegangan kabel menyentuh area perut bawah dengan ketegangan penuh selama 1 detik sebelum kembali terkontrol.',
      coachingCue:
        'Hembuskan napas saat menarik dari siku dan remas punggung tengah, lalu kembalikan beban perlahan.',
    },
  },

  'chest-supported-row': {
    id: 'chest-supported-row',
    exerciseName: 'Chest-Supported Row',
    poseFamily: 'bent_row',
    equipment: 'machine',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Trapezius Tengah, Rear Deltoid',
    primaryMuscleFocus: 'back',
    imageUrl: CHEST_SUPPORTED_ROW_IMAGE_URL,
    imageAlt: CHEST_SUPPORTED_ROW_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dada Bersandar & Lengan Terentang)',
      badgeLabel: '1. Sandaran Dada & Jangkau Handle',
      bodyStance:
        'Berdiri mantap pada pijakan mesin sambil menempelkan dada atas secara penuh dan stabil di atas bantalan miring tanpa mengangkat pinggul.',
      jointAlignment:
        'Genggam kedua pegangan mesin dengan lengan terentang ke bawah, bahu rileks memanjang ke depan, dan tulang belakang tetap netral bebas beban pinggang.',
      equipmentPlacement:
        'Atur tinggi bantalan dada sehingga tepi atasnya sejajar dengan bagian atas dada agar bahu bebas bergerak.',
      coachingCue:
        'Tekan dada ringan ke bantalan dan biarkan tulang belikat meregang terkontrol sebelum memulai tarikan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Handle & Jepit Belikat)',
      badgeLabel: '2. Tarik ke Samping Torso',
      bodyStance:
        'Tarik kedua pegangan mesin ke belakang menuju samping pinggang atau tulang rusuk bawah dengan menjaga dada tetap menempel di bantalan.',
      jointAlignment:
        'Arahkan siku ke belakang melewati torso sambil meremas kedua tulang belikat bersamaan; hindari mengangkat dada untuk mencuri momentum.',
      equipmentPlacement:
        'Tahan kontraksi puncak selama 1 detik di bagian atas gerakan sebelum menurunkan beban perlahan 2–3 detik.',
      coachingCue:
        'Hembuskan napas saat menarik dengan kekuatan punggung tengah dan lats, bukan sekadar menekuk pergelangan tangan.',
    },
  },

  'seated-band-row': {
    id: 'seated-band-row',
    exerciseName: 'Seated Resistance Band Row di Lantai',
    poseFamily: 'seated_band_row',
    equipment: 'resistance_band',
    targetMuscle: 'Punggung Tengah & Lats',
    primaryMuscleFocus: 'back',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Duduk Kaki Lurus)',
      badgeLabel: '1. Karet di Kaki',
      bodyStance: 'Duduk tegak di lantai/matras dengan kaki lurus ke depan. Lingkarkan resistance band di telapak kaki.',
      jointAlignment: 'Pegang kedua ujung band dengan lengan terentang ke depan, dada tegap, tulang belakang netral.',
      equipmentPlacement: 'Karet elastis terpasang aman di lekukan telapak kaki.',
      coachingCue: 'Tegakkan tubuh tanpa menyandar ke belakang, rasakan tarikan awal karet.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Band Row Pull)',
      badgeLabel: '2. Tarik ke Perut',
      bodyStance: 'Tarik ujung karet ke arah samping perut bawah sambil menarik siku ke belakang.',
      jointAlignment: 'Dada membusung tegap, jepit belikat bersamaan, tahan 1 detik di puncak kontraksi.',
      equipmentPlacement: 'Karet meregang dengan tegangan optimal.',
      coachingCue: 'Kembalikan lengan ke depan secara perlahan melawan tarikan elastis karet.',
    },
  },

  'inverted-row': {
    id: 'inverted-row',
    exerciseName: 'Inverted Row (Australian Pull-Up)',
    poseFamily: 'bent_row',
    equipment: 'bodyweight',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Mid-Trapezius, Rear Deltoid, Biceps Brachii',
    primaryMuscleFocus: 'back',
    imageUrl: INVERTED_ROW_IMAGE_URL,
    imageAlt: INVERTED_ROW_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Menggantung Lurus di Bawah Palang)',
      badgeLabel: '1. Menggantung Lurus',
      bodyStance: 'Pegang palang rendah dengan genggaman overhand sedikit lebih lebar dari bahu, luruskan tubuh dan kaki membentuk garis lurus seperti plank terbalik dengan tumit menumpu di lantai.',
      jointAlignment: 'Lengan lurus penuh, bahu ditarik stabil menjauhi telinga, tulang belakang netral, dan pinggul terkunci agar tidak melorot.',
      equipmentPlacement: 'Palang rendah kokoh atau Smith Machine setinggi pinggang hingga dada bawah.',
      coachingCue: 'Kencangkan otot inti dan bokong sebelum mulai menarik dada ke arah palang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Dada ke Palang)',
      badgeLabel: '2. Tarik Dada ke Palang',
      bodyStance: 'Tarik dada ke atas mendekati palang dengan mengarahkan siku ke belakang dan merapatkan kedua tulang belikat secara kuat.',
      jointAlignment: 'Tubuh tetap lurus dari kepala hingga tumit sepanjang tarikan; tahan kontraksi punggung 1 detik di puncak sebelum turun terkontrol.',
      equipmentPlacement: 'Dada sejajar atau hampir menyentuh palang di puncak tarikan.',
      coachingCue: 'Fokus menarik dengan otot punggung dan belikat, lalu turunkan tubuh perlahan ke posisi lengan lurus.',
    },
  },

  // PULL-UPS & VERTICAL PULL
  'pull-up-standard': {
    id: 'pull-up-standard',
    exerciseName: 'Standard Pull-Up di Palang Tarik',
    poseFamily: 'pull_up',
    equipment: 'pull_up_bar',
    targetMuscle: 'Latissimus Dorsi, Biceps, Forearms',
    primaryMuscleFocus: 'back',
    imageUrl: PULL_UP_IMAGE_URL,
    imageAlt: PULL_UP_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dead Hang / Scapular Engaged)',
      badgeLabel: '1. Menggantung Lurus',
      bodyStance: 'Gantung di palang tarik dengan cengkeraman overhand (telapak tangan menghadap ke depan) selebar bahu.',
      jointAlignment: 'Lengan terentang lurus, bahu ditarik aktif ke bawah (scapular depression), kaki ditekuk atau lurus.',
      equipmentPlacement: 'Palang tarik kokoh yang terpasang stabil.',
      coachingCue: 'Hindari berayun, aktifkan otot punggung sebelum mulai menarik badan ke atas.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Chin Over Bar)',
      badgeLabel: '2. Dagu di Atas Palang',
      bodyStance: 'Tarik tubuh ke atas dengan mengarahkan siku ke lantai hingga dagu melewati tinggi palang.',
      jointAlignment: 'Dada membusung ke arah palang, otot lats terkompresi maksimal di puncak gerakan.',
      equipmentPlacement: 'Palang tarik tepat di bawah dagu / dada atas.',
      coachingCue: 'Turunkan tubuh secara terkontrol penuh kembali ke posisi dead hang tanpa menjatuhkan diri.',
    },
  },

  'pull-up-variant': {
    id: 'pull-up-variant',
    exerciseName: 'Variasi Tarikan Palang (Chin-Up / Assisted Pull-Up)',
    poseFamily: 'pull_up',
    equipment: 'pull_up_bar',
    targetMuscle: 'Latissimus Dorsi, Biceps Brachii, Forearms',
    primaryMuscleFocus: 'back',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Controlled Hang / Support Setup)',
      badgeLabel: '1. Posisi Gantung / Tumpuan',
      bodyStance: 'Atur genggaman sesuai variasi (underhand supinated untuk chin-up atau bantuan counterweight/band untuk assisted pull-up).',
      jointAlignment: 'Bahu ditarik aktif turun menjauhi telinga (scapular depression) dengan otot inti terkunci.',
      equipmentPlacement: 'Palang tarik kokoh atau mesin assisted counterweight yang stabil.',
      coachingCue: 'Mulai gerakan dengan menarik belikat ke bawah tanpa mengayunkan kaki.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Top Pull Control)',
      badgeLabel: '2. Tarik Terkontrol ke Puncak',
      bodyStance: 'Tarik tubuh ke atas dengan mengarahkan siku ke bawah hingga dagu sejajar atau melewati tinggi palang.',
      jointAlignment: 'Dada terangkat ke arah palang dan turunkan tubuh perlahan 2–3 detik kembali ke posisi awal.',
      equipmentPlacement: 'Kontrol beban penuh di sepanjang fase turun.',
      coachingCue: 'Fokus pada tarikan otot punggung dan bisep secara seimbang tanpa menyentak.',
    },
  },

  'assisted-pull-up': {
    id: 'assisted-pull-up',
    exerciseName: 'Assisted Pull-Up (Mesin Counterweight)',
    poseFamily: 'pull_up',
    equipment: 'machine',
    targetMuscle: 'Latissimus Dorsi, Teres Major, Rhomboids, Rear Deltoid, Biceps Brachii',
    primaryMuscleFocus: 'back',
    imageUrl: ASSISTED_PULL_UP_IMAGE_URL,
    imageAlt: ASSISTED_PULL_UP_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berlutut di Bantalan Counterweight)',
      badgeLabel: '1. Posisi Awal di Mesin',
      bodyStance: 'Pilih beban counterweight bantuan pada pin stack, genggam handle atas selebar bahu dengan telapak tangan menghadap ke depan (overhand), lalu letakkan kedua lutut stabil di atas bantalan penopang.',
      jointAlignment: 'Turunkan tubuh terkontrol hingga kedua lengan terentang lurus di atas kepala dengan bahu aktif menjauhi telinga dan tulang belakang netral.',
      equipmentPlacement: 'Kedua lutut tertopang aman di platform bantalan counterweight mesin assisted pull-up/dip.',
      coachingCue: 'Kencangkan otot inti dan tarik tulang belikat sedikit ke bawah sebelum memulai tarikan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Dagu Sejajar Handle)',
      badgeLabel: '2. Tarik ke Atas Terkontrol',
      bodyStance: 'Tarik tubuh ke atas dengan mengarahkan kedua siku ke bawah samping rusuk hingga dagu sejajar atau melewati tinggi handle.',
      jointAlignment: 'Busungkan dada sedikit ke atas, jepit otot lats dan belikat selama 1 detik di puncak, tanpa mengayunkan pinggul.',
      equipmentPlacement: 'Bantalan counterweight bergerak naik mendatar menopang sebagian berat tubuh secara stabil.',
      coachingCue: 'Hembuskan napas saat menarik naik dan turunkan kembali perlahan 2–3 detik ke posisi lengan lurus.',
    },
  },

  'floor-lat-pull': {
    id: 'floor-lat-pull',
    exerciseName: 'Prone Scapular Cobra & Floor Lat Pull',
    poseFamily: 'floor_lat_pull',
    equipment: 'mat',
    targetMuscle: 'Punggung Atas, Belikat, Erector Spinae',
    primaryMuscleFocus: 'back',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Prone Stretch)',
      badgeLabel: '1. Tengkurap di Matras',
      bodyStance: 'Tengkurap di atas matras, kedua lengan terentang lurus ke depan seperti posisi terbang.',
      jointAlignment: 'Dahi melayang sedikit di atas matras, kaki lurus rileks di lantai.',
      equipmentPlacement: 'Matras rata yang nyaman untuk dada dan panggul.',
      coachingCue: 'Tarik napas dan bersiap mengangkat dada secara terisolasi tanpa memaksakan leher.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Scapular Lat Squeeze)',
      badgeLabel: '2. Jepit Belikat',
      bodyStance: 'Angkat dada ringan dan tarik kedua siku ke samping belakang pinggul seperti gerakan mendayung.',
      jointAlignment: 'Kedua belikat terjepit rapat, ibu jari mengarah ke atas, leher tetap rileks sejajar tulang belakang.',
      equipmentPlacement: 'Otot punggung atas berkontraksi penuh menahan posisi selama 2 detik.',
      coachingCue: 'Hembuskan napas dan rasakan penguatan otot postur punggung atas.',
    },
  },

  // HINGE & DEADLIFT
  'deadlift-rdl': {
    id: 'deadlift-rdl',
    exerciseName: 'Romanian Deadlift (Hinge Beban / Dumbbell RDL)',
    poseFamily: 'deadlift_hinge',
    equipment: 'dumbbells',
    targetMuscle: 'Hamstrings, Glutes, Punggung Bawah Netral',
    primaryMuscleFocus: 'glutes_hamstrings',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Tall Standing Posture)',
      badgeLabel: '1. Berdiri Tegak',
      bodyStance: 'Berdiri tegak dengan kaki dibuka selebar pinggul, pegang dumbbell di depan paha.',
      jointAlignment: 'Bahu ditarik ke belakang, dada terbuka, lutut memiliki kelenturan mikro (tidak kaku terkunci).',
      equipmentPlacement: 'Dumbbell dipegang rapat dengan paha depan.',
      coachingCue: 'Kunci otot perut untuk mengamankan tulang belakang lumbar.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Deep Hamstring Stretch)',
      badgeLabel: '2. Dorong Bokong Mundur',
      bodyStance: 'Dorong pinggul jauh ke belakang seolah hendak menyentuh dinding di belakang Anda.',
      jointAlignment: 'Torso condong ke depan sambil mempertahankan punggung tetap lurus, dumbbell meluncur di depan tulang kering.',
      equipmentPlacement: 'Dumbbell berhenti di bawah lutut atau pertengahan tulang kering saat paha belakang teregang kencang.',
      coachingCue: 'Tekan tumit ke lantai dan dorong pinggul maju ke depan untuk kembali tegak.',
    },
  },

  'dumbbell-sumo-deadlift': {
    id: 'dumbbell-sumo-deadlift',
    exerciseName: 'Dumbbell Sumo Deadlift',
    poseFamily: 'deadlift_hinge',
    equipment: 'dumbbells',
    targetMuscle: 'Gluteus Maximus, Adductors, Quadriceps, Hamstrings',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: DUMBBELL_SUMO_DEADLIFT_IMAGE_URL,
    imageAlt: DUMBBELL_SUMO_DEADLIFT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Kuda-Kuda Lebar Sumo)',
      badgeLabel: '1. Kuda-Kuda Lebar & Dada Tegak',
      bodyStance: 'Berdiri tegak dengan kaki dibuka jauh lebih lebar dari bahu dan ujung jari kaki mengarah serong keluar ~30–45°, pegang dumbbell tergantung lurus di antara kedua paha.',
      jointAlignment: 'Bahu ditarik stabil ke belakang, dada terbuka tegak, punggung netral, dan otot inti terkunci.',
      equipmentPlacement: 'Dumbbell menggantung vertikal tepat di garis tengah tubuh.',
      coachingCue: 'Dorong lutut membuka sejajar arah jari kaki sebelum mulai menurunkan pinggul.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Sumo Hinge & Dorong Tumit)',
      badgeLabel: '2. Turun Terkontrol & Angkat Kuat',
      bodyStance: 'Tekuk pinggul dan lutut bersamaan menurunkan dumbbell secara vertikal di antara kedua kaki sambil menjaga torso tetap lebih tegak dibanding conventional deadlift.',
      jointAlignment: 'Lutut sejajar arah jari kaki tanpa runtuh ke dalam, tulang belakang tetap lurus netral sepanjang gerakan.',
      equipmentPlacement: 'Turunkan beban hingga pertengahan tulang kering atau mendekati lantai lalu dorong lantai kuat melalui tumit.',
      coachingCue: 'Kencangkan paha dalam (adductors) dan bokong penuh saat kembali berdiri tegak.',
    },
  },

  'barbell-rdl': {
    id: 'barbell-rdl',
    exerciseName: 'Barbell Romanian Deadlift (RDL)',
    poseFamily: 'deadlift_hinge',
    equipment: 'barbell',
    targetMuscle: 'Hamstrings, Gluteus Maximus, Erector Spinae',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: BARBELL_RDL_IMAGE_URL,
    imageAlt: BARBELL_RDL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Tegak Menyangga Barbell)',
      badgeLabel: '1. Berdiri Tegak & Kunci Core',
      bodyStance: 'Berdiri tegak dengan kaki selebar pinggul memegang barbell di depan paha dengan genggaman overhand selebar bahu.',
      jointAlignment: 'Bahu ditarik stabil ke belakang (lats aktif), dada tegap terbuka, punggung netral, dan lutut sedikit lentur (soft knee).',
      equipmentPlacement: 'Barbell tergantung rapat menempel di depan paha dengan kedua lengan lurus.',
      coachingCue: 'Tarik napas dalam dan kencangkan otot inti sebelum mulai mendorong pinggul ke belakang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Hip Hinge & Regangan Hamstring)',
      badgeLabel: '2. Dorong Pinggul Mundur Terkontrol',
      bodyStance: 'Dorong pinggul jauh ke belakang (hip hinge) sambil membiarkan barbell meluncur dekat di depan paha hingga pertengahan tulang kering.',
      jointAlignment: 'Pertahankan tulang belakang tetap lurus netral dan sudut tekukan lutut tetap stabil tanpa mengubah gerakan menjadi squat.',
      equipmentPlacement: 'Hentikan penurunan di bawah lutut saat otot paha belakang terasa teregang penuh tanpa membulatkan punggung bawah.',
      coachingCue: 'Tekan tumit ke lantai dan dorong pinggul maju ke depan dengan kontraksi glutes dan hamstrings untuk kembali tegak.',
    },
  },

  'barbell-conventional-deadlift': {
    id: 'barbell-conventional-deadlift',
    exerciseName: 'Barbell Conventional Deadlift',
    poseFamily: 'deadlift_hinge',
    equipment: 'barbell',
    targetMuscle: 'Gluteus Maximus, Hamstrings, Quadriceps, Erector Spinae, Trapezius, Core',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_URL,
    imageAlt: BARBELL_CONVENTIONAL_DEADLIFT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dead-Stop Set-Up di Lantai)',
      badgeLabel: '1. Set-Up di Lantai',
      bodyStance: 'Berdiri dengan kaki selebar pinggul dan tengah telapak kaki tepat di bawah palang barbell, genggam bar tepat di luar paha dengan kedua lengan lurus.',
      jointAlignment: 'Turunkan pinggul hingga tulang kering menyentuh ringan bar, angkat dada, kunci punggung lurus netral (tidak membulat), dan tarik kelonggaran bar sebelum menarik.',
      equipmentPlacement: 'Barbell Olympic berada di lantai menempel dekat pertengahan telapak kaki.',
      coachingCue: 'Tarik napas dalam ke perut (bracing) dan aktifkan lats sebelum mendorong lantai.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Lockout Berdiri Tegak)',
      badgeLabel: '2. Dorong Lantai & Lockout',
      bodyStance: 'Dorong lantai menjauh dengan kuat melalui seluruh telapak kaki hingga bar meluncur dekat tulang kering dan paha menuju posisi berdiri tegak.',
      jointAlignment: 'Kunci lutut dan dorong pinggul maju secara penuh hingga tubuh tegak dengan bahu ditarik stabil tanpa melengkungkan pinggang ke belakang.',
      equipmentPlacement: 'Barbell tergantung lurus di depan paha dengan lengan tetap terkunci lurus.',
      coachingCue: 'Turunkan bar kembali ke lantai secara terkontrol dengan mendorong pinggul mundur lebih dulu.',
    },
  },

  'single-leg-rdl': {
    id: 'single-leg-rdl',
    exerciseName: 'Single-Leg Romanian Deadlift (Single-Leg RDL)',
    poseFamily: 'deadlift_hinge',
    equipment: 'bodyweight',
    targetMuscle: 'Hamstrings, Gluteus Maximus, Gluteus Medius, Keseimbangan Pinggul',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: SINGLE_LEG_RDL_IMAGE_URL,
    imageAlt: SINGLE_LEG_RDL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Stabil Satu Kaki)',
      badgeLabel: '1. Berdiri Seimbang',
      bodyStance: 'Berdiri tegak menopang berat badan pada satu kaki dengan lutut penopang sedikit lentur (soft knee), sementara kaki belakang ditekuk ringan atau bersiap diangkat ke belakang.',
      jointAlignment: 'Panggul sejajar menghadap ke depan (square hips), dada terbuka tegap, bahu ditarik stabil, dan otot inti terkunci.',
      equipmentPlacement: 'Tanpa beban atau beban tubuh di atas matras/lantai rata dengan kedua lengan menggantung rileks di samping tubuh.',
      coachingCue: 'Tarik napas dan kencangkan otot perut serta glutes sebelum memulai engsel pinggul.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Engsel Pinggul Satu Kaki)',
      badgeLabel: '2. Engsel Pinggul Satu Kaki',
      bodyStance: 'Dorong pinggul ke belakang sambil mencondongkan torso ke depan dan mengangkat kaki belakang lurus ke belakang hingga tubuh dan tungkai belakang sejajar.',
      jointAlignment: 'Pertahankan tulang belakang lurus netral (tidak membulat), pinggul tidak berputar miring ke samping, dan rasakan regangan kuat pada hamstring kaki penopang.',
      equipmentPlacement: 'Kedua lengan menggantung vertikal ke bawah menjaga keseimbangan dekat tulang kering.',
      coachingCue: 'Tekan telapak kaki dan tumit penopang ke lantai, lalu dorong pinggul maju dan kunci bokong untuk kembali ke posisi berdiri.',
    },
  },

  // GLUTE BRIDGE
  'glute-bridge': {
    id: 'glute-bridge',
    exerciseName: 'Glute Bridge di Lantai',
    poseFamily: 'glute_bridge',
    equipment: 'bodyweight',
    targetMuscle: 'Bokong (Gluteus Maximus), Hamstrings',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: GLUTE_BRIDGE_IMAGE_URL,
    imageAlt: GLUTE_BRIDGE_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Supine Knee Bent Setup)',
      badgeLabel: '1. Telentang Santai',
      bodyStance: 'Berbaring telentang di matras dengan lutut ditekuk, telapak kaki menapak rata di lantai selebar pinggul.',
      jointAlignment: 'Kedua lengan diletakkan di samping tubuh dengan telapak tangan menghadap ke bawah, punggung bawah rileks.',
      equipmentPlacement: 'Matras rata yang menopang punggung dengan nyaman.',
      coachingCue: 'Posisikan tumit sekitar 15–20 cm dari bokong agar glutes bekerja maksimal.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Hip Extension Lockout)',
      badgeLabel: '2. Angkat Pinggul',
      bodyStance: 'Tekan tumit kuat ke lantai dan angkat pinggul ke atas hingga tubuh membentuk garis diagonal lurus dari lutut ke bahu.',
      jointAlignment: 'Kencangkan otot bokong sekuat tenaga di puncak gerakan selama 1 detik penuh. Hindari melengkungkan pinggang berlebih.',
      equipmentPlacement: 'Tumpuan stabil pada telapak kaki dan bahu.',
      coachingCue: 'Turunkan pinggul kembali secara perlahan tanpa membiarkannya terbanting di matras.',
    },
  },

  'glute-bridge-variant': {
    id: 'glute-bridge-variant',
    exerciseName: 'Variasi Bridge & Hip Thrust (Single-Leg / Weighted / Activation)',
    poseFamily: 'glute_bridge',
    equipment: 'bodyweight',
    targetMuscle: 'Bokong (Gluteus Maximus & Medius), Hamstrings',
    primaryMuscleFocus: 'glutes_hamstrings',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Controlled Supine Bridge Setup)',
      badgeLabel: '1. Pijakan Stabil & Kunci Core',
      bodyStance: 'Berbaring telentang dengan lutut ditekuk dan punggung atas stabil di matras atau bangku sesuai variasi bridge/hip thrust.',
      jointAlignment: 'Panggul netral, dinding perut dikunci agar tulang belakang bawah tidak melengkung berlebihan.',
      equipmentPlacement: 'Tumpuan tumit stabil atau beban terpusat di lipatan pinggul.',
      coachingCue: 'Aktifkan otot inti sebelum mendorong pinggul ke atas melalui tumit.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Hip Extension)',
      badgeLabel: '2. Dorong Pinggul & Tahan',
      bodyStance: 'Angkat pinggul terkontrol hingga panggul sejajar garis lutut-bahu tanpa memantul.',
      jointAlignment: 'Jaga panggul tetap sejajar dan rata terutama pada variasi satu kaki (single-leg).',
      equipmentPlacement: 'Tahan kontraksi bokong 1–2 detik di puncak sebelum turun perlahan.',
      coachingCue: 'Turunkan pinggul terkendali tanpa kehilangan ketegangan otot bokong.',
    },
  },

  // LUNGES & SPLIT SQUATS
  'split-squat': {
    id: 'split-squat',
    exerciseName: 'Static Split Squat di Lantai',
    poseFamily: 'split_squat',
    equipment: 'bodyweight',
    targetMuscle: 'Quadriceps, Glutes, Keseimbangan Sendi',
    primaryMuscleFocus: 'quads',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Staggered Split Stance)',
      badgeLabel: '1. Langkah Terpisah',
      bodyStance: 'Ambil langkah lebar ke depan: kaki depan menapak penuh, kaki belakang bertumpu pada bantalan jemari (tumit belakang terangkat).',
      jointAlignment: 'Torso tegak lurus, pinggul menghadap lurus ke depan, tangan di pinggang atau depan dada.',
      equipmentPlacement: 'Lantai rata yang tidak licin.',
      coachingCue: 'Jaga jarak kedua kaki cukup lebar agar lutut depan tidak tertekan saat turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Dual 90-Degree Angles)',
      badgeLabel: '2. Turun Vertikal',
      bodyStance: 'Turunkan tubuh secara vertikal ke bawah hingga lutut belakang hampir menyentuh lantai.',
      jointAlignment: 'Kedua lutut membentuk sudut ~90 derajat, lutut depan tetap di atas pergelangan kaki tanpa melayang maju.',
      equipmentPlacement: 'Titik terendah dengan kestabilan penuh.',
      coachingCue: 'Tekan kaki depan untuk mendorong tubuh kembali naik secara tegak.',
    },
  },

  'bodyweight-forward-lunge': {
    id: 'bodyweight-forward-lunge',
    exerciseName: 'Forward Bodyweight Lunge',
    poseFamily: 'split_squat',
    equipment: 'bodyweight',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Hamstrings, Keseimbangan',
    primaryMuscleFocus: 'quads',
    imageUrl: FORWARD_BODYWEIGHT_LUNGE_IMAGE_URL,
    imageAlt: FORWARD_BODYWEIGHT_LUNGE_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Tegak Selebar Pinggul)',
      badgeLabel: '1. Berdiri Tegak',
      bodyStance: 'Berdiri tegak dengan kedua kaki selebar pinggul, pandangan lurus ke depan, lengan rileks di samping badan atau di pinggang, dan otot inti terkunci.',
      jointAlignment: 'Bahu rileks sejajar di atas panggul, tulang belakang netral tanpa membungkuk ke depan.',
      equipmentPlacement: 'Tanpa alat di permukaan lantai rata yang stabil dan tidak licin.',
      coachingCue: 'Tarik napas dan kencangkan otot inti sebelum melangkahkan satu kaki ke depan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Melangkah Maju 90 Derajat)',
      badgeLabel: '2. Langkah Maju & Turun',
      bodyStance: 'Langkahkan satu kaki ke depan cukup lebar lalu turunkan pinggul secara vertikal hingga kedua lutut membentuk sudut ~90 derajat dan paha depan sejajar lantai.',
      jointAlignment: 'Tumit kaki depan menapak penuh, lutut depan segaris dengan jari kaki tanpa runtuh ke dalam, lutut belakang melayang tepat di atas lantai.',
      equipmentPlacement: 'Tumpuan utama di tumit hingga telapak kaki depan tanpa menghentakkan lutut belakang ke lantai.',
      coachingCue: 'Dorong kuat melalui tumit kaki depan untuk kembali ke posisi berdiri tegak awal, lalu ganti sisi secara terkontrol.',
    },
  },

  // BICEPS CURLS
  'bicep-curl-db': {
    id: 'bicep-curl-db',
    exerciseName: 'Dumbbell Biceps Curl',
    poseFamily: 'bicep_curl',
    equipment: 'dumbbells',
    targetMuscle: 'Biceps Brachii, Brachialis, Lengan Bawah',
    primaryMuscleFocus: 'arms',
    imageUrl: DUMBBELL_BICEPS_CURL_IMAGE_URL,
    imageAlt: DUMBBELL_BICEPS_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Full Extension at Sides)',
      badgeLabel: '1. Lengan Lurus di Samping',
      bodyStance: 'Berdiri tegak dengan kaki dibuka selebar pinggul, pegang dumbbell di samping paha dengan telapak tangan menghadap ke depan atau netral siap supinasi.',
      jointAlignment: 'Siku menempel di samping tulang rusuk, bahu ditarik ke belakang, dada tegap.',
      equipmentPlacement: 'Dumbbell digenggam stabil tanpa ayunan tubuh.',
      coachingCue: 'Kunci posisi siku agar tidak maju atau mundur selama proses mengangkat beban.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Peak Bicep Flex)',
      badgeLabel: '2. Angkat Beban ke Dada',
      bodyStance: 'Tekuk siku dan angkat dumbbell ke arah dada atas sambil memutar telapak tangan menghadap ke atas (supinasi) hingga otot bisep berkontraksi maksimal.',
      jointAlignment: 'Siku tetap terpaku di samping tubuh, pergelangan tangan netral lurus (tidak menekuk ke dalam).',
      equipmentPlacement: 'Dumbbell mendekati bahu depan dengan rem otot bisep yang kuat.',
      coachingCue: 'Tahan kontraksi 1 detik di puncak, lalu turunkan dumbbell perlahan selama 3 detik.',
    },
  },

  'hammer-curl-db': {
    id: 'hammer-curl-db',
    exerciseName: 'Dumbbell Hammer Curl',
    poseFamily: 'bicep_curl',
    equipment: 'dumbbells',
    targetMuscle: 'Brachialis, Brachioradialis, Biceps Brachii',
    primaryMuscleFocus: 'arms',
    imageUrl: HAMMER_CURL_IMAGE_URL,
    imageAlt: HAMMER_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Neutral Grip at Sides)',
      badgeLabel: '1. Genggaman Netral di Samping',
      bodyStance: 'Berdiri tegak stabil dengan kaki selebar pinggul, pegang sepasang dumbbell di samping paha dengan telapak tangan saling berhadapan (genggaman netral).',
      jointAlignment: 'Siku terkunci rapat di samping tulang rusuk, bahu turun stabil, pergelangan tangan netral lurus.',
      equipmentPlacement: 'Dumbbell tergantung sejajar di sisi tubuh tanpa ayunan torso.',
      coachingCue: 'Pertahankan telapak tangan menghadap ke dalam sejak awal gerakan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Vertical Hammer Flexion)',
      badgeLabel: '2. Tekuk Siku dengan Grip Netral',
      bodyStance: 'Tekuk siku mengangkat dumbbell lurus ke arah bahu depan sambil tetap menjaga posisi ibu jari mengarah ke atas sepanjang lintasan.',
      jointAlignment: 'Siku tetap diam di samping tubuh dan pergelangan tangan tidak memutar ke supinasi maupun menekuk.',
      equipmentPlacement: 'Dumbbell berhenti di puncak kontraksi brachialis dan brachioradialis sebelum turun terkendali.',
      coachingCue: 'Tahan kontraksi puncak 1 detik lalu turunkan dumbbell perlahan selama 2–3 detik.',
    },
  },

  'preacher-curl-machine': {
    id: 'preacher-curl-machine',
    exerciseName: 'Machine Preacher Curl',
    poseFamily: 'bicep_curl',
    equipment: 'machine',
    targetMuscle: 'Biceps Brachii (Short Head), Brachialis, Lengan Bawah',
    primaryMuscleFocus: 'arms',
    imageUrl: MACHINE_PREACHER_CURL_IMAGE_URL,
    imageAlt: MACHINE_PREACHER_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Upper Arms Locked on Preacher Pad)',
      badgeLabel: '1. Sandarkan Lengan di Bantalan',
      bodyStance: 'Duduk tegak pada kursi mesin dengan kedua lengan atas dan ketiak menempel rapat di bantalan miring preacher pad.',
      jointAlignment: 'Genggam handle mesin dengan telapak tangan menghadap ke atas (supinasi) dan siku sedikit rileks tanpa terkunci penuh.',
      equipmentPlacement: 'Atur ketinggian kursi dan pin beban selectorized weight stack sesuai kemampuan terkendali.',
      coachingCue: 'Tempelkan bagian belakang lengan atas rapat pada bantalan sepanjang repetisi.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Isolated Peak Bicep Curl)',
      badgeLabel: '2. Tarik Handle & Remas Bisep',
      bodyStance: 'Tekuk siku menarik handle mesin ke arah bahu hingga otot bisep berkontraksi maksimal tanpa mengangkat siku dari bantalan.',
      jointAlignment: 'Pergelangan tangan tetap lurus sejajar lengan bawah dan torso diam tidak condong ke belakang.',
      equipmentPlacement: 'Tahan kontraksi 1 detik di puncak sebelum menurunkan handle perlahan 2–3 detik tanpa menumbuk tumpukan beban.',
      coachingCue: 'Jaga lengan atas tidak terlepas dari bantalan saat menurunkan beban.',
    },
  },

  'barbell-ez-biceps-curl': {
    id: 'barbell-ez-biceps-curl',
    exerciseName: 'Barbell / EZ-Bar Biceps Curl',
    poseFamily: 'bicep_curl',
    equipment: 'barbell',
    targetMuscle: 'Biceps Brachii, Brachialis, Brachioradialis',
    primaryMuscleFocus: 'arms',
    imageUrl: BARBELL_EZ_BICEPS_CURL_IMAGE_URL,
    imageAlt: BARBELL_EZ_BICEPS_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Standing EZ-Bar / Barbell Hold)',
      badgeLabel: '1. Berdiri Tegak & Genggam Bar',
      bodyStance:
        'Berdiri tegak dengan kaki dibuka selebar bahu, pegang EZ-bar atau barbell lurus selebar bahu dengan genggaman supinasi di depan paha.',
      jointAlignment:
        'Siku terkunci stabil di samping pinggang, dada tegap, bahu ditarik turun rileks, dan pergelangan tangan lurus mengikuti lekukan bar.',
      equipmentPlacement:
        'EZ-bar / barbell menggantung stabil dengan lengan hampir lurus tanpa mengunci sendi siku secara berlebihan.',
      coachingCue:
        'Aktifkan otot perut dan bokong agar torso tetap diam sebagai jangkar sebelum mulai menekuk siku.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Peak Supinated Curl)',
      badgeLabel: '2. Tekuk Siku & Remas Bisep',
      bodyStance:
        'Tekuk kedua siku untuk mengangkat bar melengkung ke arah dada atas sambil meremas otot bisep di titik puncak.',
      jointAlignment:
        'Jaga siku tetap diam di sisi tubuh tanpa mengayunkan punggung bawah atau mendorong bahu ke depan.',
      equipmentPlacement:
        'Tahan kontraksi 1 detik di puncak sebelum menurunkan bar perlahan selama 2–3 detik ke posisi awal.',
      coachingCue:
        'Hembuskan napas saat mengangkat bar dan rasakan ketegangan penuh di otot Biceps Brachii serta lengan bawah.',
    },
  },

  'cable-biceps-curl': {
    id: 'cable-biceps-curl',
    exerciseName: 'Cable Biceps Curl',
    poseFamily: 'bicep_curl',
    equipment: 'cable',
    targetMuscle: 'Biceps Brachii (Tegangan Konstan), Brachialis, Brachioradialis',
    primaryMuscleFocus: 'arms',
    imageUrl: CABLE_BICEPS_CURL_IMAGE_URL,
    imageAlt: CABLE_BICEPS_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Low-Pulley Straight Bar Setup)',
      badgeLabel: '1. Berdiri Tegak & Pegang Straight Bar',
      bodyStance:
        'Berdiri tegak satu langkah di depan mesin pulley bawah, pegang straight bar dengan genggaman supinasi selebar bahu dan lengan hampir lurus di depan paha.',
      jointAlignment:
        'Siku terkunci stabil di samping rusuk, dada tegap, bahu ditarik turun rileks, dan kabel sudah memiliki ketegangan awal.',
      equipmentPlacement:
        'Pulley kabel terpasang di posisi paling bawah sehingga garis tarikan kabel menyudut lembut ke depan tubuh.',
      coachingCue:
        'Kencangkan otot perut dan jaga posisi lutut sedikit rileks agar tubuh tidak ikut terayun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Peak Constant-Tension Curl)',
      badgeLabel: '2. Tarik Kabel & Remas Bisep',
      bodyStance:
        'Tekuk kedua siku untuk menarik straight bar ke arah dada atas sambil mempertahankan ketegangan konstan kabel hingga titik puncak kontraksi.',
      jointAlignment:
        'Jaga siku tetap diam di sisi torso tanpa mendorong pinggul ke depan atau mengangkat bahu.',
      equipmentPlacement:
        'Tahan kontraksi puncak 1 detik lalu turunkan straight bar perlahan 2–3 detik tanpa membiarkan tumpukan beban bertumpuk habis.',
      coachingCue:
        'Fokuskan kontraksi penuh pada otot Biceps Brachii dan rasakan tahanan kontinu kabel di sepanjang fase turun.',
    },
  },

  'bicep-curl-variant': {
    id: 'bicep-curl-variant',
    exerciseName: 'Variasi Biceps Curl (Cable / Barbell / Band)',
    poseFamily: 'bicep_curl',
    equipment: 'cable',
    targetMuscle: 'Biceps Brachii, Brachialis, Brachioradialis',
    primaryMuscleFocus: 'arms',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Stabilized Elbow Setup)',
      badgeLabel: '1. Kunci Siku & Postur',
      bodyStance: 'Pegang pegangan kabel, barbel, preacher pad, band, atau dumbbell posisi netral dengan lengan atas terkunci stabil.',
      jointAlignment: 'Bahu rileks turun menjauhi telinga, pergelangan tangan lurus sejajar lengan bawah.',
      equipmentPlacement: 'Sesuaikan tumpuan agar jalur tarikan tetap konstan tanpa momentum pinggang.',
      coachingCue: 'Jaga siku tetap diam di tempat sebelum memulai fleksi lengan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Arm Flexion)',
      badgeLabel: '2. Tekuk Terkontrol & Remas Bisep',
      bodyStance: 'Tekuk siku mengangkat beban ke arah bahu hingga otot lengan depan berkontraksi penuh.',
      jointAlignment: 'Hindari mengayunkan punggung bawah atau memajukan siku berlebihan di titik puncak.',
      equipmentPlacement: 'Turunkan beban perlahan selama 2–3 detik untuk menjaga ketegangan mekanis.',
      coachingCue: 'Fokus pada kontrol fase turun hingga lengan kembali lurus terkendali.',
    },
  },

  // LATERAL RAISES
  'lateral-raise-db': {
    id: 'lateral-raise-db',
    exerciseName: 'Dumbbell Lateral Raise',
    poseFamily: 'lateral_raise',
    equipment: 'dumbbells',
    targetMuscle: 'Bahu Samping (Lateral Deltoid)',
    primaryMuscleFocus: 'shoulders',
    imageUrl: DUMBBELL_LATERAL_RAISE_IMAGE_URL,
    imageAlt: DUMBBELL_LATERAL_RAISE_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Resting at Thighs)',
      badgeLabel: '1. Beban di Depan Paha',
      bodyStance: 'Berdiri tegap, pegang dumbbell ringan di depan atau samping paha dengan telapak tangan saling berhadapan.',
      jointAlignment: 'Siku ditekuk sedikit (sudut ~10–15°), tubuh rileks namun stabil dengan otot perut aktif.',
      equipmentPlacement: 'Dumbbell ringan yang terkendali.',
      coachingCue: 'Gunakan beban ringan untuk mengisolasi otot deltoid tanpa mengayunkan pinggang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (T-Pose Shoulder Level)',
      badgeLabel: '2. Angkat ke Samping',
      bodyStance: 'Angkat kedua lengan ke samping tubuh hingga setinggi bahu (membentuk huruf T halus).',
      jointAlignment: 'Siku memimpin gerakan sedikit lebih tinggi dari pergelangan tangan, bahu tidak terangkat ke telinga (tidak mengangkat trapezius).',
      equipmentPlacement: 'Dumbbell sejajar bahu dengan kontrol gravitasi prima.',
      coachingCue: 'Bayangkan menuangkan air dari teko di puncak gerakan, lalu turunkan secara anggun dan perlahan.',
    },
  },

  'cable-lateral-raise': {
    id: 'cable-lateral-raise',
    exerciseName: 'Cable Lateral Raise',
    poseFamily: 'lateral_raise',
    equipment: 'cable',
    targetMuscle: 'Lateral Deltoid (Bahu Samping)',
    primaryMuscleFocus: 'shoulders',
    imageUrl: CABLE_LATERAL_RAISE_IMAGE_URL,
    imageAlt: CABLE_LATERAL_RAISE_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Pulley Rendah & Handle Kabel)',
      badgeLabel: '1. Pegang Handle Kabel',
      bodyStance: 'Berdiri tegap di samping mesin kabel dengan pulley disetel pada posisi paling bawah, genggam D-handle dengan satu tangan di samping paha dan tubuh tegak stabil.',
      jointAlignment: 'Siku memiliki kelenturan mikro (~10–15°), bahu rileks turun menjauhi telinga, otot inti terkunci agar torso tidak condong berlebihan.',
      equipmentPlacement: 'Handle kabel D-grip terhubung ke pulley bawah dengan kabel sudah sedikit menegang di posisi awal.',
      coachingCue: 'Tarik napas, stabilkan tulang belikat, dan pastikan ketegangan kabel tetap aktif sebelum mengangkat lengan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Elevasi Samping Setinggi Bahu)',
      badgeLabel: '2. Angkat Samping Setinggi Bahu',
      bodyStance: 'Angkat lengan ke samping melawan tarikan kabel hingga lengan sejajar lantai setinggi bahu dengan siku tetap sedikit ditekuk.',
      jointAlignment: 'Siku memimpin gerakan sedikit lebih tinggi atau sejajar pergelangan tangan tanpa mengangkat trapezius ke telinga.',
      equipmentPlacement: 'Jalur kabel miring konstan dari pulley bawah mempertahankan beban penuh di puncak dan sepanjang fase turun.',
      coachingCue: 'Tahan 1 detik di puncak kontraksi bahu samping, lalu turunkan lengan perlahan 2–3 detik tanpa membenturkan tumpukan beban.',
    },
  },

  'lateral-raise-variant': {
    id: 'lateral-raise-variant',
    exerciseName: 'Cable / Resistance Band Lateral Raise',
    poseFamily: 'lateral_raise',
    equipment: 'cable',
    targetMuscle: 'Bahu Samping (Lateral Deltoid)',
    primaryMuscleFocus: 'shoulders',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Low Cable / Band Setup)',
      badgeLabel: '1. Tarikan Samping Stabil',
      bodyStance: 'Berdiri tegap di samping pulley bawah atau injak resistance band dengan postur inti terkunci.',
      jointAlignment: 'Siku sedikit tertekuk konstan (~10–15°) dan bahu turun stabil menjauhi telinga.',
      equipmentPlacement: 'Handle kabel rendah atau band elastis dengan tegangan awal halus.',
      coachingCue: 'Jaga torso tetap diam tanpa mengayun saat memulai abduksi bahu.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Lateral Abduction)',
      badgeLabel: '2. Angkat Terkontrol Setinggi Bahu',
      bodyStance: 'Angkat lengan ke samping dalam bidang skapula hingga setinggi bahu dengan kendali penuh.',
      jointAlignment: 'Siku memimpin gerakan halus sebelum turun perlahan melawan tahanan konstan.',
      equipmentPlacement: 'Jalur kabel/band tetap tegang hingga akhir fase turun.',
      coachingCue: 'Fokus pada kontraksi bahu samping tanpa mengangkat trapezius atas secara berlebihan.',
    },
  },

  // CORE: PLANK
  'plank-forearm': {
    id: 'plank-forearm',
    exerciseName: 'Forearm Isometric Plank di Matras',
    poseFamily: 'plank',
    equipment: 'bodyweight',
    targetMuscle: 'Transverse Abdominis, Rectus Abdominis, Obliques',
    primaryMuscleFocus: 'core',
    imageUrl: FOREARM_PLANK_IMAGE_URL,
    imageAlt: FOREARM_PLANK_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Tabletop Kneeling Setup)',
      badgeLabel: '1. Letakkan Lengan Bawah',
      bodyStance: 'Berlutut di matras dan letakkan lengan bawah di lantai sejajar dengan siku tepat di bawah bahu.',
      jointAlignment: 'Jari tangan terbuka atau mengepal santai, pandangan mengarah ke matras di antara kedua tangan.',
      equipmentPlacement: 'Matras empuk di bawah siku untuk melindungi sendi siku.',
      coachingCue: 'Atur napas rileks dan siapkan kontraksi dinding perut.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Rigid Bridge Hold)',
      badgeLabel: '2. Tahan Posisi Garis Lurus',
      bodyStance: 'Luruskan kedua kaki ke belakang dan angkat lutut dari matras, bertumpu pada ujung jari kaki dan lengan bawah.',
      jointAlignment: 'Seluruh tubuh membentuk satu garis lurus horizontal yang kaku: leher, punggung, pinggul, dan tumit sejajar sempurna.',
      equipmentPlacement: 'Posisi isometrik tanpa getaran ekstrem.',
      coachingCue: 'Tarik pusar ke arah tulang punggung, bernapaslah secara tenang dan teratur tanpa menahan napas.',
    },
  },

  'plank-variant': {
    id: 'plank-variant',
    exerciseName: 'Variasi Plank / Stabilisasi Inti (High / Side / Knee / Core)',
    poseFamily: 'plank',
    equipment: 'bodyweight',
    targetMuscle: 'Transverse Abdominis, Obliques, Stabilizer Core',
    primaryMuscleFocus: 'core',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Aligned Core Setup)',
      badgeLabel: '1. Stabilkan Bahu & Panggul',
      bodyStance: 'Atur tumpuan sesuai variasi plank (telapak tangan, sisi tubuh, atau lutut) dengan bahu sejajar di atas tumpuan.',
      jointAlignment: 'Kunci tulang belakang netral dan aktifkan dinding perut sebelum mengangkat tubuh.',
      equipmentPlacement: 'Gunakan matras rata agar sendi dan titik tumpu tetap nyaman dan stabil.',
      coachingCue: 'Hindari menahan napas saat mulai mengencangkan otot inti.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Anti-Rotation / Anti-Lateral Hold)',
      badgeLabel: '2. Tahan Garis Tubuh Stabil',
      bodyStance: 'Pertahankan panggul stabil tanpa melorot ke bawah atau bergoyang ke kiri-kanan sepanjang durasi set.',
      jointAlignment: 'Leher netral segaris dengan tulang punggung, bokong dan core terkunci aktif.',
      equipmentPlacement: 'Kontrol penuh setiap detik atau setiap sentuhan bahu tanpa hentakan.',
      coachingCue: 'Bernapas teratur dan jaga ketegangan perut konsisten hingga akhir hitungan.',
    },
  },

  // CORE: DEAD BUG
  'dead-bug': {
    id: 'dead-bug',
    exerciseName: 'Dead Bug Terkontrol di Matras',
    poseFamily: 'dead_bug',
    equipment: 'mat',
    targetMuscle: 'Otot Inti Dalam & Stabilizer Tulang Belakang',
    primaryMuscleFocus: 'core',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Tabletop on Back)',
      badgeLabel: '1. Telentang Lutut 90°',
      bodyStance: 'Berbaring telentang di matras, angkat kedua tangan lurus ke atas dan tekuk kedua lutut membentuk sudut 90° di atas pinggul.',
      jointAlignment: 'Tekan punggung bawah rapat ke lantai sehingga tidak ada celah antara pinggang dan matras.',
      equipmentPlacement: 'Matras rata yang stabil.',
      coachingCue: 'Kunci posisi punggung bawah agar tidak melengkung sama sekali.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Contralateral Extension)',
      badgeLabel: '2. Ulur Tangan & Kaki Berlawanan',
      bodyStance: 'Turunkan tangan kanan ke belakang kepala bersamaan dengan meluruskan kaki kiri ke depan mendekati lantai.',
      jointAlignment: 'Anggota tubuh melayang 5–10 cm di atas lantai tanpa menyentuh tanah, punggung bawah tetap menempel kuat di matras.',
      equipmentPlacement: 'Kontrol otot inti menjaga kestabilan panggul.',
      coachingCue: 'Tarik kembali ke posisi tengah, lalu ulangi bergantian dengan tangan kiri dan kaki kanan.',
    },
  },

  // CORE: BIRD DOG
  'bird-dog': {
    id: 'bird-dog',
    exerciseName: 'Bird Dog Stabil di Matras',
    poseFamily: 'bird_dog',
    equipment: 'mat',
    targetMuscle: 'Erector Spinae, Glutes, Core Stabilizer',
    primaryMuscleFocus: 'core',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (All-Fours Tabletop)',
      badgeLabel: '1. Posisi Merangkak Seimbang',
      bodyStance: 'Bertumpu pada kedua tangan dan lutut di atas matras (tangan di bawah bahu, lutut di bawah pinggul).',
      jointAlignment: 'Tulang punggung lurus mendatar seperti meja, leher rileks sejajar punggung, otot perut diaktifkan.',
      equipmentPlacement: 'Matras empuk melindungi lutut dan pergelangan tangan.',
      coachingCue: 'Seimbangkan berat badan secara merata di keempat titik tumpuan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Opposite Reach)',
      badgeLabel: '2. Rentangkan Lurus Sejajar',
      bodyStance: 'Rentangkan tangan kanan lurus ke depan dan kaki kiri lurus ke belakang sejajar dengan tinggi badan.',
      jointAlignment: 'Panggul tetap datar sejajar lantai (hindari memiringkan panggul), tahan 2 detik di puncak ekstensi.',
      equipmentPlacement: 'Otot bokong dan bahu berkontraksi menjaga keseimbangan.',
      coachingCue: 'Kembalikan ke matras secara perlahan dan lakukan pergantian sisi dengan halus.',
    },
  },

  // CARDIO / DYNAMIC: HIGH KNEES
  'high-knees': {
    id: 'high-knees',
    exerciseName: 'Standing High Knees (Low Impact Terkontrol)',
    poseFamily: 'high_knees',
    equipment: 'bodyweight',
    targetMuscle: 'Hip Flexors, Kardiovaskular, Otot Inti',
    primaryMuscleFocus: 'core',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Standing Athletic Stance)',
      badgeLabel: '1. Berdiri Tegak Siap',
      bodyStance: 'Berdiri tegak dengan kaki dibuka selebar pinggul, kedua lengan ditekuk santai di samping pinggang.',
      jointAlignment: 'Dada dibusungkan tegap, bahu rileks, pandangan lurus ke depan.',
      equipmentPlacement: 'Lantai rata tanpa alas licin.',
      coachingCue: 'Jaga ritme pernapasan teratur sebelum memulai angkatan kaki.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (High Knee March)',
      badgeLabel: '2. Angkat Lutut Setinggi Pinggul',
      bodyStance: 'Angkat satu lutut ke atas hingga sejajar dengan pinggul (sudut 90°), ayunkan lengan berlawanan secara ritmis.',
      jointAlignment: 'Torso tetap tegap tanpa condong membungkuk ke depan, kaki tumpuan menjejak kokoh di lantai.',
      equipmentPlacement: 'Gerakan tanpa lompatan hentakan (ramah sendi lutut dan pergelangan kaki).',
      coachingCue: 'Aktifkan otot perut bawah saat mengangkat lutut, lalu turunkan perlahan dan bergantian.',
    },
  },
  // GYM MACHINES, CABLES, & HYPERTROPHY STAPLES
  'lat-pulldown-cable': {
    id: 'lat-pulldown-cable',
    exerciseName: 'Lat Pulldown Cable Machine',
    poseFamily: 'pull_up',
    equipment: 'cable',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps Brachii',
    primaryMuscleFocus: 'back',
    imageUrl: LAT_PULLDOWN_IMAGE_URL,
    imageAlt: LAT_PULLDOWN_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Seated Overhead Stretch)',
      badgeLabel: '1. Duduk & Genggam Palang',
      bodyStance: 'Duduk tegak mengunci paha di bawah bantalan kursi, genggam palang lebih lebar dari bahu.',
      jointAlignment: 'Lengan terentang penuh ke atas, tulang belikat terasa tertarik ke atas secara terkendali.',
      equipmentPlacement: 'Cable Lat Pulldown dengan beban pin sesuai kemampuan.',
      coachingCue: 'Busungkan dada sedikit ke atas dan tarik bahu turun sebelum mulai menarik palang.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Upper Chest Pull)',
      badgeLabel: '2. Tarik ke Dada Atas',
      bodyStance: 'Tarik palang turun menuju tulang selangka dengan mengarahkan siku ke bawah dan belakang.',
      jointAlignment: 'Torso tegak stabil tanpa mengayun ke belakang secara ekstrem, kedua belikat terjepit kuat.',
      equipmentPlacement: 'Kontrol fase naik 2–3 detik untuk regangan penuh otot lats.',
      coachingCue: 'Hembuskan napas saat menarik dan rasakan kontraksi pada punggung bagian samping (lats).',
    },
  },

  'resistance-band-lat-pulldown': {
    id: 'resistance-band-lat-pulldown',
    exerciseName: 'Seated Resistance Band Lat Pulldown',
    poseFamily: 'pull_up',
    equipment: 'resistance_band',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps Brachii',
    primaryMuscleFocus: 'back',
    imageUrl: RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_URL,
    imageAlt: RESISTANCE_BAND_LAT_PULLDOWN_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Duduk & Regangan Overhead Band)',
      badgeLabel: '1. Duduk Tegak & Lengan Lurus ke Atas',
      bodyStance: 'Duduk tegak stabil dengan kedua kaki menjulur ke depan di bawah titik jangkar atas, genggam kedua sisi resistance band dengan lengan lurus ke atas.',
      jointAlignment: 'Bahu tetap turun menjauhi telinga, tulang belakang netral, dan otot inti aktif menjaga postur tetap tegak.',
      equipmentPlacement: 'Resistance band terikat kokoh pada palang atas atau jangkar atas dengan ketegangan awal ringan.',
      coachingCue: 'Tarik napas dan turunkan tulang belikat sebelum mulai menarik kedua siku ke samping bawah.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarikan Vertikal ke Samping Dada)',
      badgeLabel: '2. Tarik Siku ke Samping Pinggang',
      bodyStance: 'Tarik kedua pegangan band turun ke samping bawah menuju garis dada atas hingga siku berada di samping rusuk dan belikat berkontraksi rapat.',
      jointAlignment: 'Hindari mengayunkan torso ke belakang secara berlebihan atau mengangkat bahu mendekati telinga.',
      equipmentPlacement: 'Tahan kontraksi puncak sejenak lalu kembalikan lengan naik secara terkontrol 2–3 detik.',
      coachingCue: 'Hembuskan napas saat menarik band dan fokuskan tarikan pada otot sayap punggung (lats).',
    },
  },

  'lat-pulldown-variant': {
    id: 'lat-pulldown-variant',
    exerciseName: 'Vertical Pull / Band Pulldown Variant',
    poseFamily: 'pull_up',
    equipment: 'resistance_band',
    targetMuscle: 'Latissimus Dorsi, Rhomboids, Biceps Brachii',
    primaryMuscleFocus: 'back',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Overhead Anchor Reach)',
      badgeLabel: '1. Lengan Lurus Menggenggam Band/Kabel',
      bodyStance: 'Ambil posisi berlutut atau berdiri stabil menghadap jangkar atas.',
      jointAlignment: 'Lengan terentang ke atas dengan bahu tetap turun menjauhi telinga.',
      equipmentPlacement: 'Pastikan tahanan band atau kabel sejajar garis tarikan vertikal.',
      coachingCue: 'Aktifkan otot inti agar punggung bawah tetap netral sebelum menarik.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Vertical Pull)',
      badgeLabel: '2. Tarik Siku ke Samping Pinggang',
      bodyStance: 'Tarik siku turun ke sisi tubuh hingga belikat berkontraksi rapat.',
      jointAlignment: 'Hindari mengayunkan torso atau mengangkat bahu ke atas.',
      equipmentPlacement: 'Kembalikan lengan naik ke posisi awal secara terkontrol 2–3 detik.',
      coachingCue: 'Rasakan aktivasi otot sayap punggung (lats) di setiap repetisi.',
    },
  },

  'dumbbell-chest-press': {
    id: 'dumbbell-chest-press',
    exerciseName: 'Dumbbell Chest Press / Bench Press / Floor Press',
    poseFamily: 'push_up',
    equipment: 'dumbbells',
    targetMuscle: 'Pectoralis Major, Anterior Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'chest',
    imageUrl: DUMBBELL_CHEST_PRESS_IMAGE_URL,
    imageAlt: DUMBBELL_CHEST_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Lowered Eccentric Setup)',
      badgeLabel: '1. Bahu Terkunci & Siku 45°',
      bodyStance:
        'Berbaring stabil di bangku (flat/incline) atau matras dengan kaki menapak kuat, turunkan kedua dumbbell di samping dada secara terkendali.',
      jointAlignment:
        'Tarik tulang belikat ke belakang dan bawah (retraksi skapula), sudut siku membentuk ~45° terhadap torso dan pergelangan tangan netral.',
      equipmentPlacement:
        'Sepasang dumbbell sejajar garis dada dengan grip seimbang dan kontrol penuh.',
      coachingCue:
        'Jaga bahu tetap menempel stabil sebelum mendorong agar beban terfokus pada otot dada (Pectoralis Major).',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Lockout Press)',
      badgeLabel: '2. Dorong ke Atas & Remas Dada',
      bodyStance:
        'Dorong kedua dumbbell ke atas membentuk jalur busur halus hingga lengan hampir lurus di atas dada tanpa mengunci siku secara keras.',
      jointAlignment:
        'Kedua bahu tetap turun menjauhi telinga; turunkan beban kembali secara terkendali selama 2–3 detik.',
      equipmentPlacement:
        'Jaga jarak dumbbell sejajar dan simetris di titik puncak tanpa saling membentur keras.',
      coachingCue:
        'Hembuskan napas saat mendorong naik dan rasakan kontraksi Pectoralis Major, Anterior Deltoid, serta Triceps Brachii.',
    },
  },

  'barbell-bench-press': {
    id: 'barbell-bench-press',
    exerciseName: 'Barbell Bench Press',
    poseFamily: 'push_up',
    equipment: 'barbell',
    targetMuscle: 'Pectoralis Major, Anterior Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'chest',
    imageUrl: BARBELL_BENCH_PRESS_IMAGE_URL,
    imageAlt: BARBELL_BENCH_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Start Position — Bar at Lower Chest)',
      badgeLabel: '1. Turun ke Dada Terkontrol',
      bodyStance:
        'Berbaring stabil di flat bench dengan kedua kaki menapak kuat di lantai, turunkan barbell terkendali hingga sejajar garis dada tengah/bawah.',
      jointAlignment:
        'Tarik bahu ke belakang dan ke bawah (retraksi skapula), sudut siku ~45–60° terhadap torso, pergelangan tangan lurus sejajar lengan bawah.',
      equipmentPlacement:
        'Genggam barbell olympic sedikit lebih lebar dari lebar bahu secara simetris.',
      coachingCue:
        'Jaga punggung atas dan pinggul tetap menempel stabil di bench sebelum mendorong.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Finish Position — Full Press)',
      badgeLabel: '2. Dorong Penuh ke Atas',
      bodyStance:
        'Dorong barbell ke atas dalam jalur stabil hingga kedua lengan lurus penuh di atas garis bahu tanpa mengunci siku secara keras.',
      jointAlignment:
        'Kedua bahu tetap stabil menempel di bench; kendalikan fase turun kembali selama 2–3 detik.',
      equipmentPlacement:
        'Pastikan bar bergerak sejajar dan seimbang di atas garis dada sepanjang repetisi.',
      coachingCue:
        'Hembuskan napas saat mendorong naik dan rasakan kontraksi Pectoralis Major, Anterior Deltoid, serta Triceps Brachii.',
    },
  },

  'machine-chest-press': {
    id: 'machine-chest-press',
    exerciseName: 'Machine Chest Press',
    poseFamily: 'push_up',
    equipment: 'machine',
    targetMuscle: 'Pectoralis Major, Anterior Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'chest',
    imageUrl: MACHINE_CHEST_PRESS_IMAGE_URL,
    imageAlt: MACHINE_CHEST_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Scapula Retracted Setup)',
      badgeLabel: '1. Bahu Terkunci di Sandaran',
      bodyStance: 'Sandarkan punggung atas penuh pada bantalan, kaki menapak kuat di lantai, handle sejajar pertengahan dada.',
      jointAlignment: 'Bahu ditarik ke belakang dan ke bawah (retraksi skapula), siku membentuk sudut 45–60° terhadap torso.',
      equipmentPlacement: 'Genggam handle mesin secara simetris dengan pergelangan tangan netral lurus.',
      coachingCue: 'Kunci postur bahu sebelum mendorong agar beban terfokus ke otot dada.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Press)',
      badgeLabel: '2. Dorong & Remas Dada',
      bodyStance: 'Dorong handle ke depan hingga lengan hampir lurus tanpa mengunci sendi siku keras.',
      jointAlignment: 'Bahu tetap menempel di sandaran sepanjang dorongan, kontrol turun selama 2–3 detik.',
      equipmentPlacement: 'Beban terpandu stabil tanpa guncangan samping.',
      coachingCue: 'Bayangkan menyatukan kedua pangkal lengan ke tengah dada di puncak gerakan.',
    },
  },

  'incline-bench-press': {
    id: 'incline-bench-press',
    exerciseName: 'Incline Barbell Bench Press',
    poseFamily: 'push_up',
    equipment: 'barbell',
    targetMuscle: 'Clavicular Pectoralis Major (Dada Atas), Anterior Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'chest',
    imageUrl: INCLINE_BENCH_PRESS_IMAGE_URL,
    imageAlt: INCLINE_BENCH_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Upper Chest Eccentric Setup)',
      badgeLabel: '1. Turun ke Dada Atas Terkontrol',
      bodyStance:
        'Berbaring stabil di incline bench (30–45°) dengan kaki menapak kuat, turunkan barbell terkendali hingga sejajar garis dada atas/tulang selangka.',
      jointAlignment:
        'Tarik bahu ke belakang dan ke bawah (retraksi skapula), sudut siku ~45–60° terhadap torso, pergelangan tangan lurus sejajar lengan bawah.',
      equipmentPlacement:
        'Genggam barbell olympic sedikit lebih lebar dari bahu secara simetris pada rack miring.',
      coachingCue:
        'Jaga punggung atas dan pinggul tetap menempel stabil di bangku miring sebelum mendorong.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Upper Chest Lockout Press)',
      badgeLabel: '2. Dorong Penuh ke Atas',
      bodyStance:
        'Dorong barbell lurus ke atas di atas garis bahu hingga kedua lengan terentang penuh tanpa mengunci siku secara keras.',
      jointAlignment:
        'Pertahankan stabilitas bahu di sandaran miring dan kendalikan fase turun selama 2–3 detik.',
      equipmentPlacement:
        'Pastikan bar bergerak seimbang di atas bidang dada atas sepanjang repetisi.',
      coachingCue:
        'Hembuskan napas saat mendorong naik dan rasakan kontraksi Dada Atas (Clavicular Head), Anterior Deltoid, serta Triceps.',
    },
  },

  'bench-press-generic': {
    id: 'bench-press-generic',
    exerciseName: 'Incline / Decline Bench Press',
    poseFamily: 'push_up',
    equipment: 'barbell',
    targetMuscle: 'Clavicular / Lower Pectoralis Major, Anterior Deltoid, Triceps',
    primaryMuscleFocus: 'chest',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Scapula Retracted Setup)',
      badgeLabel: '1. Bahu Terkunci di Bangku',
      bodyStance: 'Sandarkan punggung atas stabil di bangku, kaki menapak kuat di lantai, bar sejajar garis dada target.',
      jointAlignment: 'Bahu ditarik ke belakang dan ke bawah (retraksi skapula), siku membentuk sudut 45–60° terhadap torso.',
      equipmentPlacement: 'Genggam bar secara simetris dengan pergelangan tangan netral lurus.',
      coachingCue: 'Kunci postur bahu sebelum mendorong agar beban terfokus ke otot dada.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Press)',
      badgeLabel: '2. Dorong & Remas Dada',
      bodyStance: 'Dorong bar ke atas hingga lengan hampir lurus tanpa mengunci sendi siku keras.',
      jointAlignment: 'Bahu tetap stabil sepanjang dorongan, kontrol turun selama 2–3 detik.',
      equipmentPlacement: 'Jalur gerak simetris dan terkendali di atas bidang dada.',
      coachingCue: 'Hembuskan napas saat mendorong naik dan jaga ketegangan otot dada.',
    },
  },

  'pec-deck-fly': {
    id: 'pec-deck-fly',
    exerciseName: 'Pec Deck / Machine Chest Fly',
    poseFamily: 'push_up',
    equipment: 'machine',
    targetMuscle: 'Pectoralis Major (Isolasi Dada)',
    primaryMuscleFocus: 'chest',
    imageUrl: PEC_DECK_FLY_IMAGE_URL,
    imageAlt: PEC_DECK_FLY_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Wide Chest Stretch)',
      badgeLabel: '1. Lengan Terbuka Sejajar Dada',
      bodyStance: 'Duduk tegak merapat bantalan, rentangkan kedua lengan pada handle mesin dengan siku sedikit tertekuk konstan.',
      jointAlignment: 'Dada busung terbuka, sendi bahu tetap rendah dan stabil jauh dari telinga.',
      equipmentPlacement: 'Handle mesin Pec Deck sejajar pertengahan garis dada.',
      coachingCue: 'Rasakan regangan halus pada otot dada depan tanpa membebani kapsul bahu.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Medial Squeeze)',
      badgeLabel: '2. Satukan Lengan di Depan Dada',
      bodyStance: 'Gerakkan kedua lengan mesin dalam jalur busur hingga handle bertemu di depan pertengahan dada.',
      jointAlignment: 'Sudut tekukan siku tidak berubah selama gerakan, kontraksi dada dipertahankan 1 detik.',
      equipmentPlacement: 'Kembali membuka lengan secara perlahan melawan tahanan mesin tanpa menumbuk tumpukan beban.',
      coachingCue: 'Fokus menggerakkan dari siku ke tengah dada, bukan sekadar mendorong dengan pergelangan.',
    },
  },

  'cable-chest-fly': {
    id: 'cable-chest-fly',
    exerciseName: 'Standing Cable Chest Fly',
    poseFamily: 'push_up',
    equipment: 'cable',
    targetMuscle: 'Pectoralis Major (Sternal & Clavicular) & Anterior Deltoid',
    primaryMuscleFocus: 'chest',
    imageUrl: CABLE_CHEST_FLY_IMAGE_URL,
    imageAlt: CABLE_CHEST_FLY_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Wide Cable Chest Stretch)',
      badgeLabel: '1. Lengan Terbuka Sejajar Dada',
      bodyStance:
        'Berdiri stabil dengan posisi kaki stagger (satu kaki sedikit di depan), rentangkan kedua lengan ke samping dengan siku sedikit tertekuk konstan.',
      jointAlignment:
        'Dada busung terbuka, sendi bahu tetap rendah dan stabil jauh dari telinga.',
      equipmentPlacement:
        'Pulley kabel dual-stack setinggi dada atau bahu dengan genggaman simetris.',
      coachingCue:
        'Rasakan regangan konstan pada otot dada depan tanpa mengayunkan torso.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Medial Cable Squeeze)',
      badgeLabel: '2. Satukan Handle di Depan Dada',
      bodyStance:
        'Tarik kedua handle kabel dalam jalur busur halus hingga kedua tangan bertemu di depan pertengahan dada.',
      jointAlignment:
        'Sudut tekukan siku tetap konstan sepanjang repetisi, pertahankan kontraksi puncak dada 1 detik.',
      equipmentPlacement:
        'Kembali membuka lengan secara perlahan melawan tarikan kabel yang tetap tegang.',
      coachingCue:
        'Fokus menyatukan kedua lengan atas ke garis tengah dada sambil menjaga bahu tetap turun stabil.',
    },
  },

  'dumbbell-chest-fly': {
    id: 'dumbbell-chest-fly',
    exerciseName: 'Dumbbell Chest Fly',
    poseFamily: 'push_up',
    equipment: 'dumbbells',
    targetMuscle: 'Pectoralis Major, Anterior Deltoid',
    primaryMuscleFocus: 'chest',
    imageUrl: DUMBBELL_CHEST_FLY_IMAGE_URL,
    imageAlt: DUMBBELL_CHEST_FLY_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dumbbell Sejajar di Atas Dada)',
      badgeLabel: '1. Lengan di Atas Dada',
      bodyStance:
        'Berbaring telentang stabil di atas flat bench dengan kedua telapak kaki menapak penuh di lantai dan punggung atas menempel rapat pada bantalan.',
      jointAlignment:
        'Angkat kedua dumbbell sejajar di atas pertengahan dada dengan telapak tangan saling berhadapan (neutral grip) dan siku sedikit menekuk lembut.',
      equipmentPlacement:
        'Sepasang dumbbell ditahan seimbang tepat di atas garis dada dengan bahu ditekan turun menjauhi telinga.',
      coachingCue:
        'Kunci tulang belikat di bench sebelum mulai membuka kedua lengan agar regangan berfokus pada otot dada.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Busur Lebar & Remas Dada)',
      badgeLabel: '2. Buka Lebar & Satukan Kembali',
      bodyStance:
        'Buka kedua lengan ke samping membentuk busur lebar yang terkontrol hingga sejajar dengan bahu dan terasa regangan penuh pada otot dada.',
      jointAlignment:
        'Pertahankan sudut tekukan siku konstan (tidak berubah menjadi gerakan press), lalu remas otot dada untuk menyatukan lengan kembali ke posisi awal.',
      equipmentPlacement:
        'Turunkan dumbbell 2–3 detik secara terkontrol di sejajar dada tanpa menjatuhkan siku terlalu dalam di bawah garis bahu.',
      coachingCue:
        'Bayangkan memeluk pohon besar dan hembuskan napas saat meremas kedua dumbbell kembali bertemu di atas dada.',
    },
  },

  'dumbbell-floor-fly': {
    id: 'dumbbell-floor-fly',
    exerciseName: 'Dumbbell Chest Fly / Floor Fly',
    poseFamily: 'push_up',
    equipment: 'dumbbells',
    targetMuscle: 'Pectoralis Major (Isolasi Dada)',
    primaryMuscleFocus: 'chest',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Wide Chest Stretch)',
      badgeLabel: '1. Lengan Terbuka Sejajar Dada',
      bodyStance: 'Berbaring stabil di bench atau matras, rentangkan kedua lengan dengan siku sedikit tertekuk konstan.',
      jointAlignment: 'Dada busung terbuka, sendi bahu tetap rendah dan stabil jauh dari telinga.',
      equipmentPlacement: 'Sepasang dumbbell sejajar garis dada.',
      coachingCue: 'Rasakan regangan halus pada otot dada depan tanpa membebani kapsul bahu.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Medial Squeeze)',
      badgeLabel: '2. Satukan Lengan di Depan Dada',
      bodyStance: 'Gerakkan kedua lengan dalam jalur busur hingga tangan bertemu di depan pertengahan dada.',
      jointAlignment: 'Sudut tekukan siku tidak berubah selama gerakan, kontraksi dada dipertahankan 1 detik.',
      equipmentPlacement: 'Kembali membuka lengan secara perlahan melawan tahanan.',
      coachingCue: 'Fokus menggerakkan dari siku ke tengah dada, bukan sekadar mendorong dengan pergelangan.',
    },
  },

  'reverse-pec-deck': {
    id: 'reverse-pec-deck',
    exerciseName: 'Reverse Pec Deck / Machine Rear Delt Fly',
    poseFamily: 'seated_band_row',
    equipment: 'machine',
    targetMuscle: 'Posterior Deltoids, Rhomboids, Mid Trapezius',
    primaryMuscleFocus: 'shoulders',
    imageUrl: REVERSE_PEC_DECK_IMAGE_URL,
    imageAlt: REVERSE_PEC_DECK_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dada Menghadap Bantalan Mesin)',
      badgeLabel: '1. Dada Merapat Bantalan',
      bodyStance: 'Duduk tegak menghadap mesin reverse pec deck dengan dada menempel stabil pada bantalan dada, genggam kedua handle vertikal di depan bahu.',
      jointAlignment: 'Lengan memanjang lurus ke depan dengan kelenturan mikro pada siku, bahu turun stabil menjauhi telinga, dan tulang belakang netral.',
      equipmentPlacement: 'Atur ketinggian kursi sehingga handle sejajar garis bahu dengan beban pin mesin terkontrol.',
      coachingCue: 'Jaga leher tetap rileks tanpa mengangkat bahu ke atas sebelum mulai membuka lengan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tarik Terbuka ke Belakang)',
      badgeLabel: '2. Tarik Terbuka ke Belakang',
      bodyStance: 'Sapukan kedua lengan ke samping belakang dalam busur horizontal hingga sejajar atau sedikit melewati garis bahu.',
      jointAlignment: 'Fokus menarik dari bahu belakang dan punggung atas tanpa mengayunkan torso menjauh dari bantalan.',
      equipmentPlacement: 'Turunkan kembali kedua handle ke posisi depan secara perlahan 2–3 detik tanpa membenturkan tumpukan beban.',
      coachingCue: 'Jeda 1 detik di titik puncak saat posterior deltoid dan belikat berkontraksi penuh.',
    },
  },

  'dumbbell-rear-delt-fly': {
    id: 'dumbbell-rear-delt-fly',
    exerciseName: 'Dumbbell Rear Delt Fly',
    poseFamily: 'bent_row',
    equipment: 'dumbbells',
    targetMuscle: 'Posterior Deltoid, Rhomboids, Mid Trapezius',
    primaryMuscleFocus: 'shoulders',
    imageUrl: DUMBBELL_REAR_DELT_FLY_IMAGE_URL,
    imageAlt: DUMBBELL_REAR_DELT_FLY_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Lengan Menggantung Stabil)',
      badgeLabel: '1. Posisi Awal Bahu Belakang',
      bodyStance: 'Condongkan torso ke depan dengan punggung netral lurus atau sandarkan dada stabil pada incline bench, pegang sepasang dumbbell dengan kedua lengan menggantung rileks di bawah bahu.',
      jointAlignment: 'Telapak tangan saling berhadapan (genggaman netral), siku sedikit tertekuk terkunci, dan bahu menjauh dari telinga.',
      equipmentPlacement: 'Sepasang dumbbell ringan–menengah menggantung vertikal tanpa ayunan tubuh.',
      coachingCue: 'Kunci otot inti dan jaga sudut torso tetap diam sebelum membuka lengan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Abduksi Horizontal ke Samping)',
      badgeLabel: '2. Rentangkan ke Samping Bahu',
      bodyStance: 'Angkat kedua dumbbell ke samping dalam busur lebar sejajar garis bahu hingga Posterior Deltoid dan otot belikat berkontraksi penuh.',
      jointAlignment: 'Pertahankan lekukan siku tetap konsisten sepanjang tarikan, hindari mengangkat bahu ke arah leher.',
      equipmentPlacement: 'Tahan kontraksi puncak selama 1 detik sebelum menurunkan dumbbell kembali terkontrol ke posisi awal.',
      coachingCue: 'Dorong gerakan menjauh dari tubuh menggunakan bahu belakang, bukan menarik dengan siku ke belakang pinggul seperti row.',
    },
  },

  'dumbbell-pullover': {
    id: 'dumbbell-pullover',
    exerciseName: 'Dumbbell Pullover',
    poseFamily: 'bent_row',
    equipment: 'dumbbells',
    targetMuscle: 'Latissimus Dorsi, Serratus Anterior, Pectoralis Major',
    primaryMuscleFocus: 'back',
    imageUrl: DUMBBELL_PULLOVER_IMAGE_URL,
    imageAlt: DUMBBELL_PULLOVER_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Dumbbell Di Atas Dada)',
      badgeLabel: '1. Tahan Dumbbell di Atas Dada',
      bodyStance: 'Berbaring stabil di flat bench atau matras dengan kaki menapak penuh di lantai, pegang satu dumbbell menggunakan kedua telapak tangan di atas dada.',
      jointAlignment: 'Lengan memanjang ke atas dengan siku sedikit menekuk konstan, bahu terkunci stabil ke bangku, dan tulang rusuk ditahan oleh core.',
      equipmentPlacement: 'Genggam bagian pelat dalam satu dumbbell secara simetris dengan kedua tangan.',
      coachingCue: 'Tarik napas dan kunci otot inti agar punggung bawah tidak melengkung berlebihan saat lengan mulai turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Overhead Stretch & Pull)',
      badgeLabel: '2. Turunkan ke Belakang Kepala & Tarik',
      bodyStance: 'Turunkan dumbbell perlahan dalam lintasan busur melewati belakang kepala hingga otot lats, serratus, dan dada terasa teregang penuh.',
      jointAlignment: 'Pertahankan sudut lekukan siku tetap konsisten tanpa menekuk menjadi triceps extension, lalu tarik kembali ke atas dada melalui kontraksi lats.',
      equipmentPlacement: 'Jaga kendali penuh di posisi bawah sebelum menghembuskan napas saat menarik dumbbell kembali ke atas.',
      coachingCue: 'Fokus menarik dari ketiak dan otot sayap punggung (lats), bukan mendorong dengan trisep.',
    },
  },

  'rear-delt-fly-variant': {
    id: 'rear-delt-fly-variant',
    exerciseName: 'Rear Delt Fly (Dumbbell / Cable)',
    poseFamily: 'seated_band_row',
    equipment: 'cable',
    targetMuscle: 'Posterior Deltoids, Rhomboids, Mid Trapezius',
    primaryMuscleFocus: 'shoulders',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Bent-Over / Cable Cross Reach)',
      badgeLabel: '1. Posisi Siap Bahu Belakang',
      bodyStance: 'Siapkan posisi condong pinggul dengan punggung netral (dumbbell) atau berdiri di depan dual pulley setinggi bahu (cable).',
      jointAlignment: 'Lengan menggantung atau menyilang di depan dada dengan siku sedikit tertekuk stabil.',
      equipmentPlacement: 'Beban ringan–menengah terkendali agar bahu belakang bekerja terisolasi tanpa momentum.',
      coachingCue: 'Stabilkan torso dan jauhkan bahu dari telinga sebelum membuka lengan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Horizontal Abduction)',
      badgeLabel: '2. Sapukan ke Samping Belakang',
      bodyStance: 'Buka kedua lengan ke samping belakang sejajar garis bahu hingga otot bahu belakang berkontraksi penuh.',
      jointAlignment: 'Pertahankan sudut siku tetap konstan sepanjang gerakan dan turunkan beban terkontrol.',
      equipmentPlacement: 'Kendalikan fase turun untuk menjaga ketegangan di posterior deltoid.',
      coachingCue: 'Jeda singkat di puncak kontraksi tanpa mengayunkan punggung bawah.',
    },
  },

  'leg-press': {
    id: 'leg-press',
    exerciseName: 'Leg Press 45° / Squat Mesin',
    poseFamily: 'squat',
    equipment: 'machine',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors',
    primaryMuscleFocus: 'quads',
    imageUrl: LEG_PRESS_IMAGE_URL,
    imageAlt: LEG_PRESS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Locked Back Support)',
      badgeLabel: '1. Pijakan Stabil di Platform',
      bodyStance: 'Sandarkan punggung bawah dan pinggul rapat ke jok mesin, kaki dibuka selebar bahu di platform.',
      jointAlignment: 'Jari kaki sedikit mengarah keluar, lutut sejajar jari kaki.',
      equipmentPlacement: 'Lepaskan tuas pengaman dengan kontrol penuh sebelum menekuk lutut.',
      coachingCue: 'Pastikan pinggul tidak terangkat dari kursi saat platform turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (90° Knee Flexion)',
      badgeLabel: '2. Turun Terkontrol & Dorong Tumit',
      bodyStance: 'Tekuk lutut menurunkan platform hingga paha mendekati 90°, lalu dorong naik kuat.',
      jointAlignment: 'Lutut tidak goyang ke dalam (valgus) dan tidak dikunci penuh saat mendorong ke atas.',
      equipmentPlacement: 'Beban terpusat pada tumit dan pertengahan telapak kaki.',
      coachingCue: 'Kontrol penurunan 2 detik penuh, dorong naik sambil menghembuskan napas.',
    },
  },

  'leg-press-variant': {
    id: 'leg-press-variant',
    exerciseName: 'Leg Press Variant / Calf Press on Leg Press',
    poseFamily: 'squat',
    equipment: 'machine',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Calves',
    primaryMuscleFocus: 'quads',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Supported Back Setup)',
      badgeLabel: '1. Posisi Aman di Mesin',
      bodyStance: 'Sandarkan punggung bawah dan pinggul stabil di bantalan kursi mesin.',
      jointAlignment: 'Arahkan lutut sejajar ujung kaki dengan kontrol stabil.',
      equipmentPlacement: 'Atur tumpuan kaki di platform mesin sesuai target variasi.',
      coachingCue: 'Jaga panggul tetap menempel pada bantalan jok sepanjang gerakan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Drive)',
      badgeLabel: '2. Dorong Terkontrol',
      bodyStance: 'Dorong platform secara halus tanpa mengunci sendi lutut secara keras.',
      jointAlignment: 'Pertahankan keselarasan lutut dan pergelangan kaki tetap stabil.',
      equipmentPlacement: 'Turunkan beban kembali secara terkontrol 2–3 detik.',
      coachingCue: 'Pertahankan kontrol penuh tanpa memantulkan beban di titik terbawah.',
    },
  },

  'leg-extension': {
    id: 'leg-extension',
    exerciseName: 'Seated Leg Extension Machine',
    poseFamily: 'squat',
    equipment: 'machine',
    targetMuscle: 'Quadriceps (Rectus Femoris, Vastus)',
    primaryMuscleFocus: 'quads',
    imageUrl: LEG_EXTENSION_IMAGE_URL,
    imageAlt: LEG_EXTENSION_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Aligned Knee Pivot)',
      badgeLabel: '1. Lutut Sejajar Poros Mesin',
      bodyStance: 'Duduk tegak menempel sandaran, atur bantalan kaki tepat di atas pergelangan kaki.',
      jointAlignment: 'Sendi lutut sejajar dengan sumbu putar mesin, paha tetap menapak di jok.',
      equipmentPlacement: 'Kedua tangan menggenggam handle samping kursi untuk stabilitas panggul.',
      coachingCue: 'Jaga jari kaki mengarah lurus ke atas sepanjang gerakan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Peak Quad Squeeze)',
      badgeLabel: '2. Luruskan Lutut & Tahan 1 Detik',
      bodyStance: 'Dorong bantalan ke atas hingga kedua tungkai terentang lurus sempurna.',
      jointAlignment: 'Tahan kontraksi puncak paha depan 1 detik penuh sebelum turun perlahan.',
      equipmentPlacement: 'Hindari mengayunkan pinggul atau menendang beban secara mendadak.',
      coachingCue: 'Turunkan beban 2–3 detik untuk menjaga ketegangan mekanis otot quads.',
    },
  },

  'leg-extension-variant': {
    id: 'leg-extension-variant',
    exerciseName: 'Knee Extension Variant (Band / Bodyweight)',
    poseFamily: 'squat',
    equipment: 'resistance_band',
    targetMuscle: 'Quadriceps (Rectus Femoris, Vastus)',
    primaryMuscleFocus: 'quads',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Seated Knee Flexion)',
      badgeLabel: '1. Lutut Tertekuk Stabil',
      bodyStance: 'Duduk tegak dengan lutut tertekuk dan tahanan di pergelangan kaki.',
      jointAlignment: 'Jaga panggul tetap stabil menempel di kursi.',
      equipmentPlacement: 'Atur posisi band atau beban ringan sejajar pergelangan kaki.',
      coachingCue: 'Aktifkan otot paha depan sebelum meluruskan lutut.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Knee Extension)',
      badgeLabel: '2. Luruskan Lutut Terkontrol',
      bodyStance: 'Luruskan lutut ke depan hingga paha depan berkontraksi penuh.',
      jointAlignment: 'Turunkan kembali secara terkontrol 2–3 detik tanpa menghentak.',
      equipmentPlacement: 'Pertahankan postur torso tetap tegak sepanjang repetisi.',
      coachingCue: 'Fokus pada kontraksi paha depan di puncak gerakan.',
    },
  },

  'seated-leg-curl': {
    id: 'seated-leg-curl',
    exerciseName: 'Seated Leg Curl Machine',
    poseFamily: 'deadlift_hinge',
    equipment: 'machine',
    targetMuscle: 'Hamstrings (Biceps Femoris, Semitendinosus)',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: SEATED_LEG_CURL_IMAGE_URL,
    imageAlt: SEATED_LEG_CURL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Locked Thigh Pad)',
      badgeLabel: '1. Kunci Paha di Bantalan',
      bodyStance: 'Duduk tegak, atur bantalan atas mengunci paha dengan nyaman dan roller bawah di belakang tumit.',
      jointAlignment: 'Lutut sejajar sumbu mesin, tungkai lurus terkendali di awal repetisi.',
      equipmentPlacement: 'Genggam pegangan samping agar tubuh tetap stabil selama fleksi lutut.',
      coachingCue: 'Rasakan regangan awal pada paha belakang sebelum menarik bantalan.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Hamstring Curl)',
      badgeLabel: '2. Tekuk Tumit ke Bawah Jok',
      bodyStance: 'Tekuk lutut menarik bantalan sejauh mungkin ke arah bawah bokong.',
      jointAlignment: 'Jaga punggung tetap menempel pada sandaran dan pinggul tidak terangkat.',
      equipmentPlacement: 'Kembalikan kaki secara perlahan melawan tahanan mesin selama 2–3 detik.',
      coachingCue: 'Fokus pada remasan maksimal di paha belakang pada titik terjauh tarikan.',
    },
  },

  'leg-curl-variant': {
    id: 'leg-curl-variant',
    exerciseName: 'Hamstring / Leg Curl Variant (Lying / Sliding / Bodyweight)',
    poseFamily: 'deadlift_hinge',
    equipment: 'bodyweight',
    targetMuscle: 'Hamstrings (Biceps Femoris, Semitendinosus)',
    primaryMuscleFocus: 'glutes_hamstrings',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Extended Hamstring Setup)',
      badgeLabel: '1. Tungkai Lurus Terkontrol',
      bodyStance: 'Siapkan posisi tengkurap (lying) atau telentang dengan tumit di slider/lantai (sliding curl).',
      jointAlignment: 'Pinggul stabil dan netral sebelum menekuk lutut menarik tumit.',
      equipmentPlacement: 'Pastikan tumpuan tumit atau bantalan kaki sejajar pergelangan kaki.',
      coachingCue: 'Aktifkan otot hamstring dan bokong sebelum mulai menekuk lutut.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Knee Flexion)',
      badgeLabel: '2. Tarik Tumit & Remas Hamstring',
      bodyStance: 'Tekuk lutut menarik tumit ke arah bokong secara penuh dan terkontrol.',
      jointAlignment: 'Hindari mengangkat pinggul berlebih atau menggunakan momentum punggung bawah.',
      equipmentPlacement: 'Kembalikan tungkai lurus ke posisi awal secara perlahan selama 2–3 detik.',
      coachingCue: 'Fokus pada kontraksi puncak di paha belakang sebelum kembali meluruskan lutut.',
    },
  },

  'cable-triceps-pushdown': {
    id: 'cable-triceps-pushdown',
    exerciseName: 'Cable Triceps Pushdown (Rope / Straight Bar)',
    poseFamily: 'tricep_extension',
    equipment: 'cable',
    targetMuscle: 'Triceps Brachii (Lateral & Medial Head)',
    primaryMuscleFocus: 'arms',
    imageUrl: CABLE_TRICEPS_PUSHDOWN_IMAGE_URL,
    imageAlt: CABLE_TRICEPS_PUSHDOWN_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Pinned Elbows Setup)',
      badgeLabel: '1. Kunci Siku di Samping Rusuk',
      bodyStance: 'Berdiri stabil menghadap mesin kabel atas, condongkan torso sedikit ke depan, kunci kedua siku rapat di sisi rusuk.',
      jointAlignment: 'Pergelangan tangan lurus netral, bahu turun stabil, siku sejajar tubuh dan tidak mengayun maju.',
      equipmentPlacement: 'Genggam attachment rope atau straight bar pada katrol atas mesin kabel.',
      coachingCue: 'Tarik napas dan stabilkan lengan atas sebelum mendorong kabel ke bawah.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Triceps Lockout)',
      badgeLabel: '2. Dorong ke Bawah & Remas Trisep',
      bodyStance: 'Dorong rope atau straight bar ke bawah hingga siku lurus penuh dan otot trisep berkontraksi maksimal.',
      jointAlignment: 'Hanya sendi siku yang bergerak; bahu dan punggung tetap diam sepanjang repetisi.',
      equipmentPlacement: 'Buka ujung tali di bawah (jika memakai rope) atau tahan bar sejajar paha selama 1 detik.',
      coachingCue: 'Kendalikan fase naik kembali selama 2 detik hingga lengan bawah sedikit melewati paralel lantai.',
    },
  },

  'overhead-cable-triceps-extension': {
    id: 'overhead-cable-triceps-extension',
    exerciseName: 'Overhead Cable Triceps Extension (Rope)',
    poseFamily: 'tricep_extension',
    equipment: 'cable',
    targetMuscle: 'Triceps Brachii (Long Head Stretch)',
    primaryMuscleFocus: 'arms',
    imageUrl: OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_URL,
    imageAlt: OVERHEAD_CABLE_TRICEPS_EXTENSION_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Overhead Long-Head Stretch)',
      badgeLabel: '1. Siku Tertekuk di Atas Kepala',
      bodyStance: 'Berdiri stabil dengan posisi lengan atas terangkat di samping kepala dan siku menekuk mengarah ke depan atas.',
      jointAlignment: 'Lengan atas terkunci stabil sejajar telinga, perut kencang, punggung netral tidak melengkung berlebihan.',
      equipmentPlacement: 'Genggam attachment rope kabel di belakang kepala dengan telapak tangan saling berhadapan netral.',
      coachingCue: 'Rasakan regangan penuh di bagian belakang lengan (long head trisep) sebelum meluruskan siku.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Overhead Lockout)',
      badgeLabel: '2. Ekstensi Lurus ke Atas',
      bodyStance: 'Luruskan kedua siku penuh ke atas hingga rope terentang tinggi di atas kepala dan trisep berkontraksi maksimal.',
      jointAlignment: 'Hanya sendi siku yang bergerak; jaga siku tetap menghadap ke depan tanpa melebar keluar.',
      equipmentPlacement: 'Tahan kontraksi puncak 1 detik lalu turunkan rope perlahan kembali ke posisi tekukan terkendali.',
      coachingCue: 'Kendalikan fase turun selama 2–3 detik untuk memaksimalkan stimulus regangan long head trisep.',
    },
  },

  'tricep-extension': {
    id: 'tricep-extension',
    exerciseName: 'Cable Pushdown / Overhead Triceps Extension / Skull Crusher',
    poseFamily: 'tricep_extension',
    equipment: 'cable',
    targetMuscle: 'Triceps Brachii (Long, Lateral & Medial Head)',
    primaryMuscleFocus: 'arms',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Pinned Elbows Setup)',
      badgeLabel: '1. Kunci Posisi Lengan Atas',
      bodyStance: 'Posisikan lengan atas stabil di samping rusuk (pushdown) atau tegak di atas kepala/dada (extension/skull crusher).',
      jointAlignment: 'Pergelangan tangan lurus netral, bahu turun stabil menjauhi telinga.',
      equipmentPlacement: 'Genggam rope, straight bar, EZ-bar, atau dumbbell dengan cengkeraman seimbang.',
      coachingCue: 'Hanya sendi siku yang bergerak menekuk dan meluruskan; lengan atas tetap diam.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Full Triceps Lockout)',
      badgeLabel: '2. Luruskan Siku & Remas Triceps',
      bodyStance: 'Ekstensikan siku sepenuhnya ke arah tarikan/dorongan hingga otot triceps berkontraksi maksimal.',
      jointAlignment: 'Hindari melebarkan siku ke samping atau memakai ayunan punggung.',
      equipmentPlacement: 'Kendalikan fase balik hingga siku tertekuk penuh untuk regangan otot optimal.',
      coachingCue: 'Tahan 1 detik di akhir ekstensi sebelum kembali ke posisi tekukan terkendali.',
    },
  },

  'skull-crusher': {
    id: 'skull-crusher',
    exerciseName: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
    poseFamily: 'tricep_extension',
    equipment: 'barbell',
    targetMuscle: 'Triceps Brachii (Long, Lateral & Medial Head)',
    primaryMuscleFocus: 'arms',
    imageUrl: SKULL_CRUSHER_IMAGE_URL,
    imageAlt: SKULL_CRUSHER_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berbaring dengan Lengan Lurus di Atas Dada)',
      badgeLabel: '1. Berbaring & Lengan Lurus',
      bodyStance: 'Berbaring telentang stabil di atas bangku datar dengan kedua kaki menapak kuat di lantai dan punggung atas menempel rapat pada bantalan.',
      jointAlignment: 'Pegang EZ-bar atau barbell dengan cengkeraman selebar bahu, lengan lurus ke atas sedikit condong ke belakang kepala agar tegangan trisep tetap aktif.',
      equipmentPlacement: 'EZ-bar / barbell tertahan seimbang di atas bahu-dada dengan pergelangan tangan lurus netral.',
      coachingCue: 'Kunci posisi lengan atas tetap diam dan arahkan siku ke atas sebelum mulai menekuk.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tekuk Siku ke Belakang Dahi & Ekstensi Penuh)',
      badgeLabel: '2. Turun ke Belakang Dahi & Dorong',
      bodyStance: 'Tekuk kedua siku secara terkontrol menurunkan EZ-bar menuju belakang dahi atau puncak kepala tanpa melebarkan siku ke samping.',
      jointAlignment: 'Hanya sendi siku yang bergerak menekuk dan meluruskan kembali ke posisi awal sambil menjaga lengan atas tetap stabil.',
      equipmentPlacement: 'Barbell/EZ-bar berhenti terkontrol di dekat belakang dahi sebelum didorong lurus kembali oleh kontraksi trisep.',
      coachingCue: 'Turunkan beban perlahan 2–3 detik untuk regangan optimal long head trisep, lalu hembuskan napas saat meluruskan siku.',
    },
  },

  'parallel-bar-dips': {
    id: 'parallel-bar-dips',
    exerciseName: 'Parallel Bar Dips',
    poseFamily: 'push_up',
    equipment: 'bodyweight',
    targetMuscle: 'Pectoralis Major (Dada Bawah), Anterior Deltoid, Triceps Brachii',
    primaryMuscleFocus: 'chest',
    imageUrl: PARALLEL_BAR_DIPS_IMAGE_URL,
    imageAlt: PARALLEL_BAR_DIPS_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Top Support Lockout on Parallel Bars)',
      badgeLabel: '1. Topang Lengan Lurus di Palang',
      bodyStance:
        'Genggam kedua palang sejajar dengan kuat, angkat tubuh hingga kedua lengan lurus penuh menopang berat badan dan lutut sedikit ditekuk di belakang.',
      jointAlignment:
        'Bahu ditekan turun menjauhi telinga (scapular depression), dada tegap terbuka, otot inti dan bokong terkunci stabil.',
      equipmentPlacement:
        'Palang paralel (dip station) kokoh selebar bahu atau sedikit lebih lebar.',
      coachingCue:
        'Tarik napas dan stabilkan bahu sebelum menekuk siku untuk memulai fase turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Controlled Descent & Press)',
      badgeLabel: '2. Turun Terkontrol & Dorong Naik',
      bodyStance:
        'Condongkan torso sedikit ke depan secara natural sambil menekuk siku ke belakang hingga lengan atas sejajar lantai atau bahu sedikit di bawah siku.',
      jointAlignment:
        'Jaga siku tetap rapat mengarah ke belakang tanpa melebar keluar ekstrem atau mengayunkan kaki.',
      equipmentPlacement:
        'Berhenti terkendali di titik bawah lalu dorong palang ke bawah kuat hingga lengan kembali lurus.',
      coachingCue:
        'Hembuskan napas saat mendorong naik dengan kontraksi dada bawah, bahu depan, dan trisep.',
    },
  },

  'calf-raise': {
    id: 'calf-raise',
    exerciseName: 'Calf Raise (Machine / Weighted)',
    poseFamily: 'calf_raise',
    equipment: 'machine',
    targetMuscle: 'Gastrocnemius & Soleus (Otot Betis)',
    primaryMuscleFocus: 'calves',
    imageUrl: STANDING_CALF_RAISE_IMAGE_URL,
    imageAlt: STANDING_CALF_RAISE_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Bantalan Bahu Stabil & Tumit Turun Penuh)',
      badgeLabel: '1. Tumpuan Ujung Kaki & Regangan Penuh',
      bodyStance: 'Berdiri tegak di platform mesin dengan pangkal jemari kaki menapak stabil, lutut hampir lurus, dan bantalan bahu tertopang nyaman.',
      jointAlignment: 'Pergelangan kaki sejajar netral, torso tegak lurus menopang beban tanpa membungkuk atau mengayun pinggul.',
      equipmentPlacement: 'Atur pin/beban pada mesin standing calf raise dan genggam handle samping agar posisi tubuh stabil.',
      coachingCue: 'Turunkan tumit terkontrol di bawah tepi platform hingga terasa regangan penuh di gastrocnemius dan soleus.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Jinjit Maksimal & Tahan 1–2 Detik)',
      badgeLabel: '2. Jinjit Tinggi & Remas Betis',
      bodyStance: 'Dorong beban ke atas melalui pangkal jempol kaki hingga tumit terangkat setinggi mungkin.',
      jointAlignment: 'Hindari memantul di titik terbawah agar tendon Achilles tidak mengambil alih beban mekanis otot betis.',
      equipmentPlacement: 'Tahan puncak kontraksi selama 1–2 detik dengan lutut tetap stabil dan terkendali.',
      coachingCue: 'Turunkan beban kembali secara perlahan selama 2–3 detik untuk hipertrofi betis yang optimal.',
    },
  },

  'calf-raise-bodyweight': {
    id: 'calf-raise-bodyweight',
    exerciseName: 'Standing / Seated Calf Raise (Bodyweight / Lantai)',
    poseFamily: 'calf_raise',
    equipment: 'bodyweight',
    targetMuscle: 'Gastrocnemius & Soleus (Otot Betis)',
    primaryMuscleFocus: 'calves',
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Tumpuan Ujung Kaki di Lantai)',
      badgeLabel: '1. Pijakan Stabil & Tegak',
      bodyStance: 'Berdiri tegak di lantai rata dengan jemari kaki menapak stabil atau duduk dengan beban terkontrol di atas paha.',
      jointAlignment: 'Pergelangan kaki sejajar, lutut rileks tanpa mengunci keras, tubuh seimbang.',
      equipmentPlacement: 'Gunakan berat badan atau dumbbell di samping tubuh/paha tanpa bantalan mesin.',
      coachingCue: 'Siapkan rentang gerak penuh dengan kendali sebelum mendorong jinjit.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Jinjit Tinggi & Tahan 1–2 Detik)',
      badgeLabel: '2. Jinjit Penuh & Turun Perlahan',
      bodyStance: 'Dorong tubuh ke atas melalui pangkal jempol kaki hingga jinjit maksimal.',
      jointAlignment: 'Hindari hentakan melompat atau memantul agar otot betis bekerja penuh.',
      equipmentPlacement: 'Tahan 1–2 detik di puncak jinjit sebelum tumit kembali menyentuh lantai.',
      coachingCue: 'Turun perlahan 2–3 detik dengan kendali penuh di setiap repetisi.',
    },
  },

  'dumbbell-goblet-squat': {
    id: 'dumbbell-goblet-squat',
    exerciseName: 'Dumbbell Goblet Squat',
    poseFamily: 'squat',
    equipment: 'dumbbells',
    targetMuscle: 'Quadriceps, Gluteus Maximus, Adductors',
    primaryMuscleFocus: 'quads',
    imageUrl: DUMBBELL_GOBLET_SQUAT_IMAGE_URL,
    imageAlt: DUMBBELL_GOBLET_SQUAT_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Tegak Menahan Dumbbell di Dada)',
      badgeLabel: '1. Dekap Dumbbell di Dada',
      bodyStance:
        'Berdiri tegak dengan kaki dibuka selebar bahu, jari kaki sedikit menyerong keluar, dan dekap satu dumbbell secara vertikal tepat di depan dada dengan kedua telapak tangan.',
      jointAlignment:
        'Dada tegap membusung, siku rapat mengarah ke bawah, bahu turun stabil, dan tulang belakang netral terkunci.',
      equipmentPlacement:
        'Satu dumbbell dipegang mantap pada bagian pelat atas di depan sternum tanpa membebani punggung bawah.',
      coachingCue:
        'Tarik napas ke diafragma (bracing) dan distribusikan tumpuan beban merata di seluruh telapak kaki sebelum mulai turun.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Jongkok Paralel & Dorong Naik)',
      badgeLabel: '2. Turun Paralel & Dorong Tumit',
      bodyStance:
        'Dorong pinggul sedikit ke belakang dan tekuk lutut terkontrol hingga paha sejajar atau sedikit di bawah paralel lantai dengan siku mengarah ke bagian dalam lutut.',
      jointAlignment:
        'Pertahankan lutut segaris arah jari kaki tanpa goyang ke dalam, tumit tetap menapak penuh, dan torso tetap tegak.',
      equipmentPlacement:
        'Dumbbell tetap menempel stabil di depan dada sepanjang fase turun dan dorongan naik.',
      coachingCue:
        'Hembuskan napas sambil menekan kuat melalui pertengahan telapak kaki dan tumit untuk kembali berdiri tegak.',
    },
  },

  'dumbbell-rdl': {
    id: 'dumbbell-rdl',
    exerciseName: 'Dumbbell Romanian Deadlift (RDL)',
    poseFamily: 'deadlift_hinge',
    equipment: 'dumbbells',
    targetMuscle: 'Hamstrings, Gluteus Maximus, Erector Spinae',
    primaryMuscleFocus: 'glutes_hamstrings',
    imageUrl: DUMBBELL_RDL_IMAGE_URL,
    imageAlt: DUMBBELL_RDL_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Berdiri Tegak Memegang Sepasang Dumbbell)',
      badgeLabel: '1. Berdiri Tegak & Kunci Core',
      bodyStance:
        'Berdiri tegak dengan kaki selebar pinggul sambil memegang sepasang dumbbell rapat di depan paha menggunakan kedua lengan lurus.',
      jointAlignment:
        'Bahu ditarik stabil ke belakang (lats aktif), dada tegap terbuka, punggung netral, dan lutut sedikit lentur (soft knee).',
      equipmentPlacement:
        'Sepasang dumbbell tergantung rapat menyentuh bagian depan paha dengan genggaman kuat dan pergelangan tangan netral.',
      coachingCue:
        'Tarik napas dalam, kencangkan otot inti (bracing), dan siapkan engsel pinggul sebelum menurunkan beban.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Hip Hinge & Regangan Hamstring)',
      badgeLabel: '2. Dorong Pinggul Mundur Terkontrol',
      bodyStance:
        'Dorong pinggul jauh ke belakang (hip hinge) sambil meluncurkan sepasang dumbbell rapat di depan paha hingga pertengahan tulang kering.',
      jointAlignment:
        'Pertahankan tulang belakang lurus netral serta sudut tekukan lutut tetap stabil tanpa mengubah gerakan menjadi squat.',
      equipmentPlacement:
        'Hentikan penurunan di bawah lutut saat otot hamstring terasa teregang penuh tanpa membulatkan punggung bawah.',
      coachingCue:
        'Tekan tumit ke lantai dan dorong pinggul maju dengan kontraksi glutes dan hamstrings untuk kembali berdiri tegak.',
    },
  },

  'overhead-dumbbell-triceps-extension': {
    id: 'overhead-dumbbell-triceps-extension',
    exerciseName: 'Overhead Dumbbell Triceps Extension',
    poseFamily: 'tricep_extension',
    equipment: 'dumbbells',
    targetMuscle: 'Triceps Brachii (Long, Lateral & Medial Head)',
    primaryMuscleFocus: 'arms',
    imageUrl: OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_URL,
    imageAlt: OVERHEAD_DUMBBELL_TRICEPS_EXTENSION_IMAGE_ALT,
    step1: {
      stepNumber: 1,
      stepName: 'Posisi Awal (Lengan Lurus Menyangga Dumbbell di Atas Kepala)',
      badgeLabel: '1. Luruskan Lengan di Atas Kepala',
      bodyStance:
        'Duduk tegak stabil di bangku (atau berdiri seimbang) dengan kedua lengan lurus di atas kepala memegang satu dumbbell menggunakan kedua telapak tangan di bawah pelat atas.',
      jointAlignment:
        'Siku menghadap lurus ke atas tanpa mengunci ekstrem, bahu turun stabil menjauhi telinga, dan tulang belakang netral dengan otot inti terkunci.',
      equipmentPlacement:
        'Dumbbell tertahan seimbang tepat di atas kepala sehingga otot trisep berada pada ketegangan stabil sebelum mulai menekuk siku.',
      coachingCue:
        'Tarik napas dan jaga posisi lengan atas tetap tegak di samping telinga sebelum menurunkan dumbbell ke belakang kepala.',
    },
    step2: {
      stepNumber: 2,
      stepName: 'Posisi Gerakan / Kontraksi (Tekuk Siku ke Belakang Kepala & Dorong Lurus)',
      badgeLabel: '2. Regangan Penuh & Ekstensi Trisep',
      bodyStance:
        'Tekuk kedua siku perlahan menurunkan dumbbell terkontrol ke belakang kepala hingga otot trisep (terutama long head) terasa teregang optimal.',
      jointAlignment:
        'Hanya sendi siku yang bergerak menekuk dan meluruskan; jaga siku tetap menghadap depan dan tidak melebar ke samping.',
      equipmentPlacement:
        'Berhenti terkontrol di titik regangan bawah lalu dorong dumbbell lurus kembali ke atas dengan kontraksi penuh trisep.',
      coachingCue:
        'Kendalikan fase turun 2–3 detik untuk regangan maksimal long head trisep, lalu hembuskan napas saat meluruskan lengan ke posisi awal.',
    },
  },
};


export function getExerciseImageReference(
  exercise?: ExerciseVisualLookupInput | null
): ExerciseVisualImageReference | null {
  return getExerciseImageFromRegistry(exercise);
}

/**
 * Helper to match any exercise name or ID to its visual registry entry.
 * Provides fallback to the closest movement pattern if not an exact match.
 */
export function getExerciseVisual(exercise: ExerciseVisualLookupInput): ExerciseVisualItem {
  const name = (exercise.name || exercise.exerciseName || '').toLowerCase();
  const equip = (exercise.equipment || '').toLowerCase();

  // Dedicated Dumbbell Chest Press visual match (strictly isolated from machine/barbell/push-up/triceps isolation)
  if (isDumbbellChestPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-chest-press'];
  }

  // Dedicated Barbell Bench Press visual match (strictly isolated from Incline Bench Press, Dumbbell, and Machine)
  if (isBarbellBenchPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-bench-press'];
  }

  // Dedicated Pec Deck / Machine Chest Fly visual match (strictly isolated from Reverse Pec Deck, Cable Fly, and Chest Press)
  if (isPecDeckFlyExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['pec-deck-fly'];
  }

  // Dedicated Machine Chest Press visual match (strictly isolated from Barbell Bench Press, Incline Bench Press, Dumbbell, and Pec Deck)
  if (isMachineChestPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['machine-chest-press'];
  }

  // Dedicated Incline Barbell Bench Press visual match (strictly isolated from Flat Barbell, Machine, and Dumbbell)
  if (isInclineBenchPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['incline-bench-press'];
  }

  // Dedicated Standing Cable Chest Fly visual match (strictly isolated from Pec Deck, Dumbbell Floor Fly, and Chest Press)
  if (isCableChestFlyExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['cable-chest-fly'];
  }

  // Dedicated Standard Push-Up visual match (strictly isolated from Pike/Knee/Wall/Diamond/Archer/Decline & weighted chest presses)
  if (isPushUpExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['pushup-standard'];
  }

  // Dedicated Dumbbell Lateral Raise visual match (strictly isolated from Cable/Band Lateral Raise & Dumbbell Shoulder Press)
  if (isDumbbellLateralRaiseExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['lateral-raise-db'];
  }

  // Dedicated Pull-Up visual match (strictly isolated from Chin-Up, Lat Pulldown, Assisted Pull-Up, & Inverted Row)
  if (isPullUpExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['pull-up-standard'];
  }

  // Dedicated Bodyweight Squat visual match (strictly isolated from Barbell/Goblet/Smith/Pistol/Split/Sumo Squat)
  if (isBodyweightSquatExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['squat-bodyweight'];
  }

  // Dedicated Machine Shoulder Press visual match (strictly isolated from Dumbbell/Barbell Shoulder Press & Machine Chest Press)
  if (isMachineShoulderPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['machine-shoulder-press'];
  }

  // Dedicated Cable Triceps Pushdown visual match (strictly isolated from Overhead Cable Triceps Extension, Skull Crusher, & Kickback)
  if (isCableTricepsPushdownExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['cable-triceps-pushdown'];
  }

  // Dedicated Overhead Cable Triceps Extension visual match (strictly isolated from Cable Triceps Pushdown, Overhead DB Extension, Skull Crusher, & Kickback)
  if (isOverheadCableTricepsExtensionExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['overhead-cable-triceps-extension'];
  }

  // Dedicated Forearm Plank visual match (strictly isolated from High Plank, Side Plank, Knee Plank, & Shoulder Taps)
  if (isForearmPlankExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['plank-forearm'];
  }

  // Dedicated Dumbbell Biceps Curl visual match (strictly isolated from Hammer Curl, Preacher Curl, Cable Curl, & Barbell Curl)
  if (isDumbbellBicepsCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['bicep-curl-db'];
  }

  // Dedicated Dumbbell Hammer Curl visual match (strictly isolated from Dumbbell Biceps Curl, Preacher Curl, Cable Curl, & Barbell Curl)
  if (isHammerCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['hammer-curl-db'];
  }

  // Dedicated Machine Preacher Curl visual match (strictly isolated from Dumbbell Preacher Curl, Dumbbell Biceps Curl, Hammer Curl, & Cable Curl)
  if (isMachinePreacherCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['preacher-curl-machine'];
  }

  // Dedicated Pike Push-Up visual match (strictly isolated from Standard/Wall/Knee/Diamond/Archer Push-Ups & Weighted Overhead Press)
  if (isPikePushUpExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['pike-push-up'];
  }

  // Dedicated Glute Bridge visual match (strictly isolated from Single-Leg Glute Bridge, Hip Thrust, RDL, & Warm-Up Primers)
  if (isGluteBridgeExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['glute-bridge'];
  }

  // Dedicated Parallel Bar Dips visual match (strictly isolated from Floor Tricep Dips, Bench Dips, Assisted Chin/Dip, & Cable Pushdowns)
  if (isParallelBarDipsExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['parallel-bar-dips'];
  }

  // Dedicated Forward Bodyweight Lunge visual match (strictly isolated from Bulgarian Split Squat, Static Split Squat, Reverse Lunge, & Weighted Lunges)
  if (isForwardBodyweightLungeExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['bodyweight-forward-lunge'];
  }

  // Dedicated Inverted Row / Australian Pull-Up visual match (strictly isolated from Pull-Up, Assisted Pull-Up, Chin-Up, Lat Pulldown, & Dumbbell/Barbell/Doorway Rows)
  if (isInvertedRowExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['inverted-row'];
  }

  // Dedicated One-Arm Dumbbell Row visual match (strictly isolated from Dumbbell Bent-Over Row, Chest-Supported Row, Barbell Row, Cable Row, & Inverted Row)
  if (isOneArmDumbbellRowExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['one-arm-dumbbell-row'];
  }

  // Dedicated Barbell Conventional Deadlift visual match (strictly isolated from Romanian Deadlift, Single-Leg RDL, Sumo Deadlift, & Trap-Bar Deadlift)
  if (isBarbellConventionalDeadliftExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-conventional-deadlift'];
  }

  // Dedicated Dumbbell Shoulder Press visual match (strictly isolated from Machine Shoulder Press, Barbell OHP, Kettlebell OHP, & Pike Push-Up)
  if (isDumbbellShoulderPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-shoulder-press'];
  }

  // Dedicated Assisted Pull-Up (Mesin Counterweight) visual match (strictly isolated from Standard Pull-Up, Resistance Band Assisted Pull-Up, Chin-Up, & Lat Pulldown)
  if (isAssistedPullUpExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['assisted-pull-up'];
  }

  // Dedicated Skull Crusher visual match (strictly isolated from Cable Triceps Pushdown, Overhead Cable/DB Triceps Extension, Kickback, & Dips)
  if (isSkullCrusherExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['skull-crusher'];
  }

  // Dedicated Single-Leg RDL visual match (strictly isolated from Conventional Deadlift, Barbell/DB RDL, Bodyweight Hip Hinge, & Good Morning)
  if (isSingleLegRdlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['single-leg-rdl'];
  }

  // Dedicated Cable Lateral Raise visual match (strictly isolated from Dumbbell Lateral Raise, Band Lateral Raise, & Cable Rear Delt Fly)
  if (isCableLateralRaiseExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['cable-lateral-raise'];
  }

  // Dedicated Reverse Pec Deck visual match (strictly isolated from Pec Deck Chest Fly, Dumbbell Rear Delt Fly, & Cable Rear Delt Fly)
  if (isReversePecDeckExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['reverse-pec-deck'];
  }

  // Dedicated Calf Raise (Machine / Weighted) visual match (strictly isolated from bodyweight/floor/seated calf raises)
  if (isCalfRaiseMachineExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['calf-raise'];
  }

  // Dedicated Smith Machine Squat visual match (strictly isolated from Bodyweight/Barbell/Goblet/Split/Pistol/Sumo Squat & Leg Press)
  if (isSmithMachineSquatExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['smith-machine-squat'];
  }

  // Dedicated Barbell Romanian Deadlift (RDL) visual match (strictly isolated from Conventional Deadlift, Dumbbell RDL, & Single-Leg RDL)
  if (isBarbellRomanianDeadliftExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-rdl'];
  }

  // Dedicated Seated Leg Curl visual match (strictly isolated from Lying Leg Curl, Sliding Floor Hamstring Curl, & Leg Extension)
  if (isSeatedLegCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['seated-leg-curl'];
  }

  // Dedicated Leg Press visual match (strictly isolated from Smith Machine Squat, Calf Press, Leg Extension, & Leg Curl)
  if (isLegPressExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['leg-press'];
  }

  // Dedicated Lat Pulldown visual match (strictly isolated from Pull-Up, Assisted Pull-Up, Resistance Band Lat Pulldown, & Seated Cable Row)
  if (isLatPulldownExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['lat-pulldown-cable'];
  }

  // Dedicated Leg Extension visual match (strictly isolated from Seated Leg Curl, Leg Press, Smith Machine Squat, & Triceps Extension)
  if (isLegExtensionExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['leg-extension'];
  }

  // Dedicated Barbell / EZ-Bar Biceps Curl visual match (strictly isolated from Dumbbell Biceps Curl, Hammer Curl, Cable Biceps Curl, Preacher Curl, & Skull Crusher)
  if (isBarbellEzBicepsCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-ez-biceps-curl'];
  }

  // Dedicated Cable Biceps Curl visual match (strictly isolated from Barbell/EZ-Bar Biceps Curl, Dumbbell Biceps Curl, Hammer Curl, Preacher Curl, & Cable Triceps)
  if (isCableBicepsCurlExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['cable-biceps-curl'];
  }

  // Dedicated Barbell Row visual match (strictly isolated from One-Arm Dumbbell Row, Dumbbell Bent-Over Row, Chest-Supported Row, Cable Row, Band Row, & Inverted Row)
  if (isBarbellRowExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-row'];
  }

  // Dedicated Seated Cable Row visual match (strictly isolated from Barbell Row, One-Arm Dumbbell Row, Dumbbell Bent-Over Row, Chest-Supported Row, Band Row, & Inverted Row)
  if (isSeatedCableRowExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['seated-cable-row'];
  }

  // Dedicated Chest-Supported Row visual match (strictly isolated from Barbell Row, Seated Cable Row, One-Arm Dumbbell Row, Chest-Supported Dumbbell Row, Band Row, & Inverted Row)
  if (isChestSupportedRowExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['chest-supported-row'];
  }

  // Dedicated Barbell Back Squat visual match (strictly isolated from Smith Machine Squat, Goblet Squat, Bodyweight Squat, Split/Bulgarian/Pistol/Sumo Squat, & Leg Press)
  if (isBarbellBackSquatExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['barbell-back-squat'];
  }

  // Dedicated Dumbbell Chest Fly visual match (strictly isolated from Floor Fly matras-only entries, Pec Deck, Cable Chest Fly, Dumbbell Chest Press, & Dumbbell Pullover)
  if (isDumbbellChestFlyExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-chest-fly'];
  }

  // Dedicated Dumbbell Goblet Squat visual match (strictly isolated from Barbell Back Squat, Smith Machine Squat, Bodyweight Squat, Kettlebell Goblet Squat, Split/Pistol/Sumo Squat, & Leg Press)
  if (isDumbbellGobletSquatExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-goblet-squat'];
  }

  // Dedicated Dumbbell Romanian Deadlift (RDL) visual match (strictly isolated from Barbell RDL, Barbell Conventional Deadlift, Single-Leg RDL, Bodyweight Hip Hinge, & Kettlebell Swing)
  if (isDumbbellRomanianDeadliftExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-rdl'];
  }

  // Dedicated Overhead Dumbbell Triceps Extension visual match (strictly isolated from Overhead Cable Triceps Extension, Cable Triceps Pushdown, Skull Crusher, Kickback, & Band Overhead Extension)
  if (isOverheadDumbbellTricepsExtensionExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['overhead-dumbbell-triceps-extension'];
  }

  // Dedicated Dumbbell Rear Delt Fly visual match (strictly isolated from Reverse Pec Deck, Cable Rear Delt Fly, & Dumbbell Lateral Raise)
  if (isDumbbellRearDeltFlyExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-rear-delt-fly'];
  }

  // Dedicated Dumbbell Pullover visual match (strictly isolated from Dumbbell Chest Fly, Dumbbell Bench Press, & Cable Pullover)
  if (isDumbbellPulloverExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-pullover'];
  }

  // Dedicated Dumbbell Sumo Deadlift visual match (strictly isolated from Dumbbell RDL, Barbell Sumo Deadlift, & Dumbbell Conventional Deadlift)
  if (isDumbbellSumoDeadliftExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-sumo-deadlift'];
  }

  // Dedicated Seated Resistance Band Lat Pulldown visual match (strictly isolated from Lat Pulldown Machine, Pull-Up, Seated Cable Row, & Resistance Band Shoulder Press)
  if (isResistanceBandLatPulldownExercise(exercise)) {
    return EXERCISE_VISUAL_REGISTRY['resistance-band-lat-pulldown'];
  }

  // Triceps & Arm Isolation matches
  if (
    name.includes('skull crusher') ||
    name.includes('tricep') ||
    name.includes('pushdown') ||
    name.includes('kickback')
  ) {
    return EXERCISE_VISUAL_REGISTRY['tricep-extension'];
  }
  if (name.includes('calf')) return EXERCISE_VISUAL_REGISTRY['calf-raise-bodyweight'];
  if (name.includes('bicep') || name.includes('curl')) {
    if (name.includes('leg curl') || name.includes('hamstring curl')) {
      return EXERCISE_VISUAL_REGISTRY['leg-curl-variant'];
    }
    return EXERCISE_VISUAL_REGISTRY['bicep-curl-variant'];
  }

  // Shoulders & Rear Delt matches
  if (name.includes('reverse pec deck') || name.includes('rear delt') || name.includes('reverse fly')) {
    return EXERCISE_VISUAL_REGISTRY['rear-delt-fly-variant'];
  }
  if (name.includes('lateral raise')) return EXERCISE_VISUAL_REGISTRY['lateral-raise-variant'];
  if (name.includes('press') && (name.includes('shoulder') || name.includes('overhead') || name.includes('ohp'))) {
    return EXERCISE_VISUAL_REGISTRY['overhead-press-db'];
  }

  // Chest & Machine Horizontal Push matches
  if (name.includes('chest fly') || name.includes('floor fly')) {
    return EXERCISE_VISUAL_REGISTRY['dumbbell-floor-fly'];
  }
  if (name.includes('pec deck')) {
    return EXERCISE_VISUAL_REGISTRY['pec-deck-fly'];
  }
  if (name.includes('chest press') || name.includes('bench press') || name.includes('floor press')) {
    return EXERCISE_VISUAL_REGISTRY['bench-press-generic'];
  }
  if (name.includes('wall push') || name.includes('incline wall')) return EXERCISE_VISUAL_REGISTRY['pushup-wall'];
  if (name.includes('knee push')) return EXERCISE_VISUAL_REGISTRY['pushup-knee'];
  if (name.includes('pike push')) return EXERCISE_VISUAL_REGISTRY['overhead-press-db'];
  if (name.includes('push-up') || name.includes('pushup')) return EXERCISE_VISUAL_REGISTRY['pushup-variant'];

  // Lower Body Machines, Squats & Hinges
  if (name.includes('leg press')) return EXERCISE_VISUAL_REGISTRY['leg-press-variant'];
  if (name.includes('leg extension')) return EXERCISE_VISUAL_REGISTRY['leg-extension-variant'];
  if (name.includes('leg curl')) return EXERCISE_VISUAL_REGISTRY['leg-curl-variant'];
  if (name.includes('sumo')) return EXERCISE_VISUAL_REGISTRY['squat-sumo'];
  if (name.includes('squat') && (name.includes('split') || name.includes('lunge'))) return EXERCISE_VISUAL_REGISTRY['split-squat'];
  if (name.includes('squat')) return EXERCISE_VISUAL_REGISTRY['squat-variant'];
  if (name.includes('deadlift') || name.includes('rdl') || name.includes('hinge') || name.includes('good morning')) {
    return EXERCISE_VISUAL_REGISTRY['deadlift-rdl'];
  }
  if (name.includes('glute bridge') || name.includes('bridge')) return EXERCISE_VISUAL_REGISTRY['glute-bridge-variant'];

  // Back & Vertical/Horizontal Pull
  if (name.includes('lat pulldown') || (name.includes('pulldown') && !name.includes('floor'))) {
    return EXERCISE_VISUAL_REGISTRY['lat-pulldown-variant'];
  }
  if (name.includes('cobra') || name.includes('floor lat pull') || name.includes('y-t-w')) {
    return EXERCISE_VISUAL_REGISTRY['floor-lat-pull'];
  }
  if (name.includes('band row') || name.includes('cable row') || name.includes('seated cable row')) {
    return EXERCISE_VISUAL_REGISTRY['seated-band-row'];
  }
  if (name.includes('bent-over') || name.includes('row') || name.includes('pullover')) {
    return EXERCISE_VISUAL_REGISTRY['bent-row-db'];
  }
  if (name.includes('pull-up') || name.includes('pull up') || name.includes('chin-up')) {
    return EXERCISE_VISUAL_REGISTRY['pull-up-variant'];
  }

  // Core
  if (name.includes('plank')) return EXERCISE_VISUAL_REGISTRY['plank-variant'];
  if (name.includes('dead bug')) return EXERCISE_VISUAL_REGISTRY['dead-bug'];
  if (name.includes('bird dog')) return EXERCISE_VISUAL_REGISTRY['bird-dog'];
  if (name.includes('knees') || name.includes('march') || name.includes('kardio') || name.includes('crunch') || name.includes('twist')) {
    return EXERCISE_VISUAL_REGISTRY['high-knees'];
  }

  // Pattern fallback
  const pattern = exercise.movementPattern;
  if (pattern === 'squat') return EXERCISE_VISUAL_REGISTRY['squat-variant'];
  if (pattern === 'horizontal_push') {
    if (equip.includes('machine') || equip.includes('mesin') || equip.includes('bench') || equip.includes('cable')) {
      return EXERCISE_VISUAL_REGISTRY['bench-press-generic'];
    }
    return EXERCISE_VISUAL_REGISTRY['pushup-variant'];
  }
  if (pattern === 'vertical_push') return EXERCISE_VISUAL_REGISTRY['overhead-press-db'];
  if (pattern === 'horizontal_pull') {
    if (equip.includes('cable') || equip.includes('machine') || equip.includes('mesin')) {
      return EXERCISE_VISUAL_REGISTRY['seated-band-row'];
    }
    return EXERCISE_VISUAL_REGISTRY['bent-row-db'];
  }
  if (pattern === 'vertical_pull') {
    if (equip.includes('cable') || equip.includes('machine') || equip.includes('mesin')) {
      return EXERCISE_VISUAL_REGISTRY['lat-pulldown-variant'];
    }
    return EXERCISE_VISUAL_REGISTRY['pull-up-variant'];
  }
  if (pattern === 'hinge') return EXERCISE_VISUAL_REGISTRY['deadlift-rdl'];
  if (pattern === 'lunge') return EXERCISE_VISUAL_REGISTRY['split-squat'];
  if (pattern === 'core') return EXERCISE_VISUAL_REGISTRY['plank-variant'];
  if (pattern === 'isolation') return EXERCISE_VISUAL_REGISTRY['bicep-curl-variant'];

  // Default fallback
  return EXERCISE_VISUAL_REGISTRY['squat-variant'];
}
