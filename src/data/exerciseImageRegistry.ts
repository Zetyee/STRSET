import { CAPABILITY_BY_ID } from './capabilitiesRegistry';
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

export type { ExerciseVisualImageReference, ExerciseVisualLookupInput };

export const EXERCISE_IMAGE_ASSETS_BASE_DIR = '/assets/exercises';
export const LEGACY_EXERCISE_IMAGE_ASSETS_DIR = '/assets/aistudio';

export interface ExerciseImageRegistryEntry {
  exerciseId: string;
  imageUrl: string;
  imageAlt?: string;
  captionTitle?: string;
  subtitle?: string;
  /**
   * Optional verified 1-to-1 substitution/legacy IDs that represent the exact same exercise.
   * Never map merely similar movements or distinct variations here.
   */
  exactAliasIds?: readonly string[];
  /**
   * Optional strict predicate for legacy program slots that combine or adapt multiple variants.
   */
  matcher?: (exercise?: ExerciseVisualLookupInput | null) => boolean;
}

export interface ResolvedExerciseImage extends ExerciseVisualImageReference {
  exerciseId: string;
}

/**
 * Helper untuk mendaftarkan ilustrasi statis berbasis canonical exercise ID.
 * - Jika `fileNameOrUrl` dimulai dengan `/assets/`, path digunakan langsung.
 * - Jika hanya nama file (misal `'dumbbell_triceps_kickback.png'`), otomatis diarahkan ke
 *   `/assets/exercises/dumbbell_triceps_kickback.png`.
 * - Metadata tampilan (`captionTitle`, `subtitle`, `imageAlt`) otomatis diambil dari
 *   sumber data utama aplikasi (`CAPABILITY_BY_ID`) bila tidak dioverride.
 */
export function defineExerciseImage(
  exerciseId: string,
  fileNameOrUrl: string,
  options?: Omit<ExerciseImageRegistryEntry, 'exerciseId' | 'imageUrl'>
): ExerciseImageRegistryEntry {
  const trimmed = fileNameOrUrl.trim();
  const imageUrl = trimmed.startsWith('/assets/')
    ? trimmed
    : `${EXERCISE_IMAGE_ASSETS_BASE_DIR}/${trimmed.replace(/^\/+/, '')}`;

  return {
    exerciseId,
    imageUrl,
    ...(options || {}),
  };
}

/**
 * Verified 1-to-1 ID aliases strictly linking identical exercises across
 * program substitution pools and canonical Capability Registry IDs.
 * Never add loose similarity mappings here.
 */
export const VERIFIED_EXACT_ID_ALIASES: Record<string, string> = {
  'sub-sliding-leg-curl': 'sliding_hamstring_curl',
  'sub-pallof-press': 'pallof_press',
  'sub-hanging-knee-raise': 'hanging_leg_raise',
  'sub-hanging-toes-bar': 'hanging_leg_raise',
  'sub-straight-leg-raise': 'lying_leg_raise',
  'sub-band-row': 'resistance_band_row',
  'sub-db-tricep-kickback': 'dumbbell_triceps_kickback',
  'sub-barbell-ohp': 'seated_shoulder_press',
  'sub-russian-twist': 'russian_twist',
  'sub-weighted-crunch': 'weighted_crunch',
};

/**
 * -----------------------------------------------------------------------------
 * CENTRALIZED EXERCISE IMAGE REGISTRY (Single Source of Truth)
 * -----------------------------------------------------------------------------
 * Digunakan oleh seluruh halaman:
 *   1. Menu Latihan (`Dashboard.tsx` & `WorkoutPlayerModal.tsx`)
 *   2. Progressive Overload (`ProgressiveOverloadModal.tsx`)
 *   3. Profil & Kemampuan (`ProfileCapabilitiesView.tsx` & `CapabilityRecordModal.tsx`)
 *
 * Cara menambah 1 atau banyak ilustrasi baru sekaligus:
 *   1. Simpan file gambar (.png / .webp / .jpg) ke folder `public/assets/exercises/`
 *   2. Tambahkan 1 baris pemetaan berdasarkan canonical exercise ID di sini, misalnya:
 *      `dumbbell_triceps_kickback: defineExerciseImage('dumbbell_triceps_kickback', 'dumbbell_triceps_kickback.png'),`
 */
export const EXERCISE_IMAGE_REGISTRY: Record<string, ExerciseImageRegistryEntry> = {
  dumbbell_bench_press: defineExerciseImage(
    'dumbbell_bench_press',
    '/assets/aistudio/FD9A8EA8-45A5-4330-9FE9-055CC6A39302_fe0ef037.jpeg',
    {
      captionTitle: 'Dumbbell Chest Press',
      subtitle: 'Pectoralis Major · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Chest Press (posisi awal di bawah dan dorongan penuh ke atas) dengan fokus otot Pectoralis Major, Anterior Deltoid, dan Triceps Brachii.',
      matcher: isDumbbellChestPressExercise,
    }
  ),

  barbell_bench_press: defineExerciseImage(
    'barbell_bench_press',
    '/assets/aistudio/Ilustrasi_Anatomi_Bench_Press_Dua_Tahap_02fedee4.webp',
    {
      captionTitle: 'Barbell Bench Press',
      subtitle: 'Pectoralis Major · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell Bench Press (posisi awal di dada dan posisi akhir dorongan penuh ke atas) dengan fokus otot Pectoralis Major, Anterior Deltoid, dan Triceps Brachii.',
      matcher: isBarbellBenchPressExercise,
    }
  ),

  pec_deck_fly: defineExerciseImage(
    'pec_deck_fly',
    '/assets/aistudio/Ilustrasi_Anatomi_Chest_Press_98d1111f.webp',
    {
      captionTitle: 'Pec Deck / Machine Chest Fly',
      subtitle: 'Pectoralis Major · Anterior Deltoid',
      imageAlt:
        'Ilustrasi anatomi dan teknik Pec Deck / Machine Chest Fly (posisi lengan terbuka sejajar dada dan kontraksi menyatukan lengan di depan dada) dengan fokus otot Pectoralis Major dan Anterior Deltoid.',
      matcher: isPecDeckFlyExercise,
    }
  ),

  machine_chest_press: defineExerciseImage(
    'machine_chest_press',
    '/assets/aistudio/Ilustrasi_Chest_Press_dengan_Otot_Disorot_64601fe8.png',
    {
      captionTitle: 'Machine Chest Press',
      subtitle: 'Pectoralis Major · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Machine Chest Press (posisi awal handle sejajar dada dan dorongan penuh ke depan) dengan fokus otot Pectoralis Major, Anterior Deltoid, dan Triceps Brachii.',
      matcher: isMachineChestPressExercise,
    }
  ),

  incline_bench_press: defineExerciseImage(
    'incline_bench_press',
    '/assets/aistudio/Ilustrasi_Press_Bench_Miring_Berfokus_Otot_befabd50.png',
    {
      captionTitle: 'Incline Barbell Bench Press',
      subtitle: 'Clavicular Pectoralis · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Incline Barbell Bench Press (posisi awal di dada atas pada bangku miring dan dorongan penuh ke atas) dengan fokus otot Clavicular Pectoralis Major, Anterior Deltoid, dan Triceps Brachii.',
      matcher: isInclineBenchPressExercise,
    }
  ),

  cable_chest_fly: defineExerciseImage(
    'cable_chest_fly',
    '/assets/aistudio/Ilustrasi_Cable_Fly_Anatomi_Ganda_b9c51651.png',
    {
      captionTitle: 'Standing Cable Chest Fly',
      subtitle: 'Pectoralis Major · Anterior Deltoid',
      imageAlt:
        'Ilustrasi anatomi dan teknik Standing Cable Chest Fly (posisi lengan terbuka sejajar dada pada dual pulley dan kontraksi menyatukan kedua handle kabel di depan dada) dengan fokus otot Pectoralis Major dan Anterior Deltoid.',
      matcher: isCableChestFlyExercise,
    }
  ),

  push_up: defineExerciseImage(
    'push_up',
    '/assets/aistudio/Ilustrasi_Anatomi_Push-Up_Dua_Posisi_2a2f296a.png',
    {
      captionTitle: 'Standard Push-Up',
      subtitle: 'Pectoralis Major · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Standard Push-Up (posisi awal plank penuh dan posisi bawah dada melayang di atas lantai) dengan fokus otot Pectoralis Major, Anterior Deltoid, dan Triceps Brachii.',
      matcher: isPushUpExercise,
    }
  ),

  dumbbell_lateral_raise: defineExerciseImage(
    'dumbbell_lateral_raise',
    '/assets/aistudio/Lateral_Raises_65ba3e3c.png',
    {
      captionTitle: 'Dumbbell Lateral Raise',
      subtitle: 'Lateral Deltoid · Upper Trapezius',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Lateral Raise (posisi berdiri memegang dumbbell di samping paha dan mengangkat kedua lengan ke samping setinggi bahu) dengan fokus otot Lateral Deltoid dan Upper Trapezius.',
      matcher: isDumbbellLateralRaiseExercise,
    }
  ),

  pull_up: defineExerciseImage(
    'pull_up',
    '/assets/aistudio/Ilustrasi_Anatomi_Pull-Up_Dua_Fase_9e39f174.png',
    {
      captionTitle: 'Pull-Up',
      subtitle: 'Latissimus Dorsi · Teres Major · Rear Deltoid · Biceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Standard Pull-Up (posisi awal menggantung dead-hang overhand di palang tarik dan posisi puncak menarik tubuh hingga dagu melewati palang) dengan fokus otot Latissimus Dorsi, Teres Major, Rear Deltoid, dan Biceps Brachii.',
      matcher: isPullUpExercise,
    }
  ),

  bodyweight_squat: defineExerciseImage(
    'bodyweight_squat',
    '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Squat_c0393251.png',
    {
      captionTitle: 'Bodyweight Squat',
      subtitle: 'Quadriceps · Gluteus Maximus · Adductors',
      imageAlt:
        'Ilustrasi anatomi dan teknik Bodyweight Squat / Air Squat (posisi berdiri tegak dengan lengan lurus ke depan dan posisi jongkok paha sejajar lantai) dengan fokus otot Quadriceps, Gluteus Maximus, dan Adductors.',
      matcher: isBodyweightSquatExercise,
    }
  ),

  machine_shoulder_press: defineExerciseImage(
    'machine_shoulder_press',
    '/assets/aistudio/Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171.png',
    {
      captionTitle: 'Machine Shoulder Press',
      subtitle: 'Anterior & Lateral Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Machine Shoulder Press (posisi duduk memegang handle mesin setinggi bahu dan mendorong penuh ke atas kepala) dengan fokus otot Anterior & Lateral Deltoid serta Triceps Brachii.',
      matcher: isMachineShoulderPressExercise,
    }
  ),

  cable_triceps_pushdown: defineExerciseImage(
    'cable_triceps_pushdown',
    '/assets/aistudio/Perbandingan_Pushdown_Trisep_Kabel_3965ac98.png',
    {
      captionTitle: 'Cable Triceps Pushdown',
      subtitle: 'Triceps Brachii (Lateral & Medial Head)',
      imageAlt:
        'Ilustrasi anatomi dan teknik Cable Triceps Pushdown dengan attachment Rope dan Straight Bar (posisi siku tertekuk di awal dan ekstensi penuh menekan kabel ke bawah) dengan fokus otot Triceps Brachii.',
      matcher: isCableTricepsPushdownExercise,
    }
  ),

  overhead_cable_triceps_extension: defineExerciseImage(
    'overhead_cable_triceps_extension',
    '/assets/aistudio/Ekstensi_Trisep_Kabel__Posisi_Awal_dan_Akhir_6d2beeef.png',
    {
      captionTitle: 'Overhead Cable Triceps Extension',
      subtitle: 'Triceps Brachii (Long Head Stretch)',
      imageAlt:
        'Ilustrasi anatomi dan teknik Overhead Cable Triceps Extension dengan attachment Rope (posisi siku tertekuk di belakang kepala dan ekstensi penuh ke atas) dengan fokus otot Triceps Brachii.',
      matcher: isOverheadCableTricepsExtensionExercise,
    }
  ),

  plank: defineExerciseImage(
    'plank',
    '/assets/aistudio/Ilustrasi_Anatomi_Plank_dengan_Otot_Inti_Disorot_dea4cae2.png',
    {
      captionTitle: 'Forearm Plank',
      subtitle: 'Transversus Abdominis · Rectus Abdominis · Obliques · Erector Spinae',
      imageAlt:
        'Ilustrasi anatomi dan teknik Forearm Plank di atas matras (posisi siku sejajar di bawah bahu dan tubuh lurus horizontal dari kepala hingga tumit) dengan fokus otot inti Transversus Abdominis, Rectus Abdominis, Obliques, dan Erector Spinae.',
      matcher: isForearmPlankExercise,
    }
  ),

  dumbbell_biceps_curl: defineExerciseImage(
    'dumbbell_biceps_curl',
    '/assets/aistudio/Ilustrasi_Anatomi_Biceps_Curl_Danmarkimi_0af5b250.png',
    {
      captionTitle: 'Dumbbell Biceps Curl',
      subtitle: 'Biceps Brachii · Brachialis · Brachioradialis',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Biceps Curl (posisi awal lengan lurus memegang dumbbell di samping paha dan posisi puncak menekuk siku dengan rotasi supinasi) dengan fokus otot Biceps Brachii, Brachialis, dan Brachioradialis.',
      matcher: isDumbbellBicepsCurlExercise,
    }
  ),

  hammer_curl: defineExerciseImage(
    'hammer_curl',
    '/assets/aistudio/Perbandingan_Hammer_Curl_Berdumbel_cd73ba4c.png',
    {
      captionTitle: 'Dumbbell Hammer Curl',
      subtitle: 'Brachialis · Brachioradialis · Biceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Hammer Curl tampak samping (posisi awal lengan lurus memegang dumbbell genggaman netral di samping paha dan posisi puncak menekuk siku ke atas) dengan fokus otot Brachialis, Brachioradialis, dan Biceps Brachii.',
      matcher: isHammerCurlExercise,
    }
  ),

  preacher_curl: defineExerciseImage(
    'preacher_curl',
    '/assets/aistudio/Ilustrasi_Curl_Preacher_Dua_Posisi_772d577c.png',
    {
      captionTitle: 'Machine Preacher Curl',
      subtitle: 'Biceps Brachii (Short Head) · Brachialis · Selectorized Machine',
      imageAlt:
        'Ilustrasi anatomi dan teknik Machine Preacher Curl dengan selectorized weight stack (posisi awal lengan lurus tertumpu pada bantalan miring dan posisi puncak menekuk siku ke atas) dengan fokus otot Biceps Brachii (Short Head) dan Brachialis.',
      matcher: isMachinePreacherCurlExercise,
    }
  ),

  pike_push_up: defineExerciseImage(
    'pike_push_up',
    '/assets/aistudio/Ilustrasi_Pike_Push-Up_Dua_Tahap_5edf20ed.png',
    {
      captionTitle: 'Pike Push-Up',
      subtitle: 'Anterior Deltoid · Triceps Brachii · Bodyweight Overhead Press',
      imageAlt:
        'Ilustrasi anatomi dan teknik Pike Push-Up dua tahap (posisi awal huruf V terbalik lengan lurus dan posisi turun membentuk segitiga siku di depan tangan) dengan fokus otot Anterior Deltoid, Triceps Brachii, dan Upper Pectoralis.',
      matcher: isPikePushUpExercise,
    }
  ),

  glute_bridge: defineExerciseImage(
    'glute_bridge',
    '/assets/aistudio/Ilustrasi_Anatomi_Glute_Bridge_eb01f602.png',
    {
      captionTitle: 'Glute Bridge',
      subtitle: 'Gluteus Maximus · Hamstrings · Hip Stability',
      imageAlt:
        'Ilustrasi anatomi dan teknik Glute Bridge dua tahap (posisi awal telentang dengan lutut tertekuk di matras dan posisi puncak mengangkat pinggul membentuk garis lurus) dengan fokus otot Gluteus Maximus dan Hamstrings.',
      matcher: isGluteBridgeExercise,
    }
  ),

  bodyweight_dips: defineExerciseImage(
    'bodyweight_dips',
    '/assets/aistudio/Ilustrasi_Dip__Posisi_Awal_dan_Turun_79be29a3.png',
    {
      captionTitle: 'Parallel Bar Dips',
      subtitle: 'Pectoralis Major (Lower) · Anterior Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Parallel Bar Dips dua tahap (posisi awal lengan lurus menopang tubuh di atas palang sejajar dan posisi turun menekuk siku terkontrol) dengan fokus otot Pectoralis Major (dada bawah), Anterior Deltoid, dan Triceps Brachii.',
      matcher: isParallelBarDipsExercise,
    }
  ),

  bodyweight_lunge: defineExerciseImage(
    'bodyweight_lunge',
    '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Lunge_0adc741a.png',
    {
      captionTitle: 'Forward Bodyweight Lunge',
      subtitle: 'Quadriceps · Gluteus Maximus · Hamstrings',
      imageAlt:
        'Ilustrasi anatomi dan teknik Forward Bodyweight Lunge dua tahap (posisi awal berdiri tegak dan posisi melangkah maju membentuk sudut 90 derajat pada kedua lutut) dengan fokus otot Quadriceps, Gluteus Maximus, dan Hamstrings.',
      matcher: isForwardBodyweightLungeExercise,
    }
  ),

  inverted_row: defineExerciseImage(
    'inverted_row',
    '/assets/aistudio/Diagram_Anatomi_Inverted_Row_Dua_Posisi_a27a725f.png',
    {
      captionTitle: 'Inverted Row / Australian Pull-Up',
      subtitle: 'Latissimus Dorsi · Rhomboids · Rear Deltoid · Biceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Inverted Row / Australian Pull-Up dua posisi (posisi awal menggantung lurus di bawah palang rendah dan posisi puncak menarik dada ke arah palang) dengan fokus otot Latissimus Dorsi, Rhomboids, Rear Deltoid, dan Biceps Brachii.',
      matcher: isInvertedRowExercise,
    }
  ),

  one_arm_dumbbell_row: defineExerciseImage(
    'one_arm_dumbbell_row',
    '/assets/aistudio/Ilustrasi_Anatomi_Dumbbell_Row_Dua_Posisi_b6669f1d.png',
    {
      captionTitle: 'One-Arm Dumbbell Row',
      subtitle: 'Latissimus Dorsi · Rhomboids · Mid-Trapezius · Biceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik One-Arm Dumbbell Row di bangku dua posisi (posisi awal lengan menggantung lurus memegang dumbbell dengan satu lutut dan tangan bertumpu di bench, dan posisi puncak menarik siku ke samping pinggang) dengan fokus otot Latissimus Dorsi, Rhomboids, Trapezius, dan Biceps Brachii.',
      matcher: isOneArmDumbbellRowExercise,
    }
  ),

  barbell_conventional_deadlift: defineExerciseImage(
    'barbell_conventional_deadlift',
    '/assets/aistudio/Ilustrasi_Anatomi_Deadlift_Dua_Pose_41f4eeb6.png',
    {
      captionTitle: 'Barbell Conventional Deadlift',
      subtitle: 'Gluteus Maximus · Hamstrings · Quadriceps · Erector Spinae',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell Conventional Deadlift dua pose (posisi awal set-up membungkuk menggenggam barbell dari lantai dan posisi puncak berdiri tegak mengunci pinggul) dengan fokus otot Gluteus Maximus, Hamstrings, Quadriceps, Erector Spinae, dan Traps.',
      matcher: isBarbellConventionalDeadliftExercise,
    }
  ),

  dumbbell_shoulder_press: defineExerciseImage(
    'dumbbell_shoulder_press',
    '/assets/aistudio/Diagram_Anatomi_Shoulder_Press_Dumbbell_8f4ec753.png',
    {
      captionTitle: 'Dumbbell Shoulder Press',
      subtitle: 'Anterior & Lateral Deltoid · Triceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Shoulder Press dua posisi (posisi awal memegang sepasang dumbbell setinggi telinga/bahu dan posisi puncak mendorong kedua dumbbell ke atas kepala) dengan fokus otot Anterior & Lateral Deltoid serta Triceps Brachii.',
      matcher: isDumbbellShoulderPressExercise,
    }
  ),

  assisted_pull_up: defineExerciseImage(
    'assisted_pull_up',
    '/assets/aistudio/Ilustrasi_Anatomi_Lat_Pulldown_Berbantuan_7b4ef31d.png',
    {
      captionTitle: 'Assisted Pull-Up (Mesin Counterweight)',
      subtitle: 'Latissimus Dorsi · Teres Major · Rhomboids · Biceps Brachii',
      imageAlt:
        'Ilustrasi anatomi dan teknik Assisted Pull-Up pada mesin counterweight dua posisi (posisi awal berlutut di atas bantalan counterweight dengan lengan menggantung lurus memegang handle atas, dan posisi puncak menarik dagu sejajar palang) dengan fokus otot Latissimus Dorsi, Teres Major, Rhomboids, Rear Deltoid, dan Biceps Brachii.',
      matcher: isAssistedPullUpExercise,
    }
  ),

  skull_crusher: defineExerciseImage(
    'skull_crusher',
    '/assets/aistudio/Ilustrasi_Ekstensi_Trisep_dengan_Bar_EZ_434a908f.png',
    {
      captionTitle: 'Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension)',
      subtitle: 'Triceps Brachii (Long, Lateral & Medial Head)',
      imageAlt:
        'Ilustrasi anatomi dan teknik Skull Crusher (Lying EZ-Bar / Barbell Triceps Extension) di atas bangku datar dua posisi (posisi awal lengan lurus memegang EZ-bar di atas dada/bahu dan posisi bawah menekuk siku menurunkan bar ke belakang dahi/kepala) dengan fokus otot Triceps Brachii.',
      matcher: isSkullCrusherExercise,
    }
  ),

  bodyweight_rdl_hinge: defineExerciseImage(
    'bodyweight_rdl_hinge',
    '/assets/aistudio/Ilustrasi_Anatomi_Latihan_Pinggul_Monokrom_5407723c.png',
    {
      captionTitle: 'Single-Leg Romanian Deadlift (Single-Leg RDL)',
      subtitle: 'Gluteus Maximus · Hamstrings · Hip Stability',
      imageAlt:
        'Ilustrasi anatomi dan teknik Single-Leg Romanian Deadlift (Single-Leg RDL) dua pose (posisi awal berdiri menopang satu kaki dengan lutut belakang menekuk dan posisi engsel pinggul ke belakang sambil mengangkat satu kaki lurus sejajar torso) dengan fokus otot Gluteus Maximus, Hamstrings, dan stabilitas pinggul.',
      matcher: isSingleLegRdlExercise,
    }
  ),

  cable_lateral_raise: defineExerciseImage(
    'cable_lateral_raise',
    '/assets/aistudio/Angkat_Samping_Kabel_dengan_Sorotan_Bahu_38b4e222.png',
    {
      captionTitle: 'Cable Lateral Raise',
      subtitle: 'Lateral Deltoid · Upper Trapezius · Pulley Rendah',
      imageAlt:
        'Ilustrasi anatomi dan teknik Cable Lateral Raise dengan pulley rendah dan handle kabel dua posisi (posisi awal lengan di samping tubuh memegang handle dari pulley bawah dan posisi puncak mengangkat lengan ke samping setinggi bahu) dengan fokus otot Lateral Deltoid dan Upper Trapezius.',
      matcher: isCableLateralRaiseExercise,
    }
  ),

  reverse_pec_deck: defineExerciseImage(
    'reverse_pec_deck',
    '/assets/aistudio/Ilustrasi_Fly_Bahu_Belakang_Duduk_443c332a.png',
    {
      captionTitle: 'Reverse Pec Deck / Machine Rear Delt Fly',
      subtitle: 'Posterior Deltoid · Rhomboids · Mid-Trapezius',
      imageAlt:
        'Ilustrasi anatomi dan teknik Reverse Pec Deck / Machine Rear Delt Fly dua posisi (posisi awal duduk dengan dada menghadap bantalan mesin memegang kedua handle di depan dan posisi puncak menarik kedua lengan terbuka ke belakang) dengan fokus otot Posterior Deltoid, Rhomboids, dan Mid-Trapezius.',
      matcher: isReversePecDeckExercise,
    }
  ),

  standing_calf_raise: defineExerciseImage(
    'standing_calf_raise',
    '/assets/aistudio/Ilustrasi_Angkat_Betis_Anatomi_Fitness_f7dd18fa.png',
    {
      captionTitle: 'Calf Raise (Machine / Weighted)',
      subtitle: 'Gastrocnemius · Soleus · Standing Calf Raise Machine',
      imageAlt:
        'Ilustrasi anatomi dan teknik Calf Raise (Machine / Weighted) pada mesin standing calf raise dua posisi (posisi awal tumit turun penuh meregangkan otot betis dan posisi puncak jinjit maksimal dengan bantalan bahu stabil) dengan fokus otot Gastrocnemius dan Soleus.',
      matcher: isCalfRaiseMachineExercise,
    }
  ),

  smith_machine_squat: defineExerciseImage(
    'smith_machine_squat',
    '/assets/aistudio/Ilustrasi_Squat_Smith_Machine_Anatomi_80075c83.png',
    {
      captionTitle: 'Smith Machine Squat',
      subtitle: 'Quadriceps · Gluteus Maximus · Adductors · Rel Terpandu',
      imageAlt:
        'Ilustrasi anatomi dan teknik Smith Machine Squat dua posisi pada mesin rel terpandu (posisi awal berdiri tegak menyangga bar di punggung atas dan posisi jongkok paha paralel lantai) dengan fokus otot Quadriceps dan Gluteus Maximus.',
      matcher: isSmithMachineSquatExercise,
    }
  ),

  romanian_deadlift: defineExerciseImage(
    'romanian_deadlift',
    '/assets/aistudio/Ilustrasi_Anatomi_Romanian_Deadlift_Barbel_ae9d3d06.png',
    {
      captionTitle: 'Barbell Romanian Deadlift (RDL)',
      subtitle: 'Hamstrings · Gluteus Maximus · Erector Spinae',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell Romanian Deadlift (RDL) dua posisi (posisi awal berdiri tegak memegang barbell di depan paha dan posisi engsel pinggul menurunkan bar di depan tulang kering) dengan fokus otot Hamstrings, Gluteus Maximus, dan Erector Spinae.',
      matcher: isBarbellRomanianDeadliftExercise,
    }
  ),

  seated_leg_curl: defineExerciseImage(
    'seated_leg_curl',
    '/assets/aistudio/super_resolution_20261217231450763_99251b88.jpeg',
    {
      captionTitle: 'Seated Leg Curl',
      subtitle: 'Hamstrings (Biceps Femoris · Semitendinosus) · Mesin Seated Leg Curl',
      imageAlt:
        'Ilustrasi anatomi dan teknik Seated Leg Curl pada mesin leg curl duduk dua posisi (posisi awal duduk tegak dengan bantalan pengunci paha dan tungkai lurus di atas roller betis, serta posisi puncak menekuk lutut ke bawah dengan sorotan otot Hamstrings).',
      matcher: isSeatedLegCurlExercise,
    }
  ),

  leg_press: defineExerciseImage(
    'leg_press',
    '/assets/aistudio/Ilustrasi_Anatomi_Leg_Press_Dua_Posisi_400944fc.png',
    {
      captionTitle: 'Leg Press',
      subtitle: 'Quadriceps · Gluteus Maximus · Adductors · Mesin Leg Press 45°',
      imageAlt:
        'Ilustrasi anatomi dan teknik Leg Press 45° pada mesin leg press dua posisi (posisi awal lutut ditekuk menurunkan platform beban dan posisi mendorong platform ke atas dengan kaki menapak stabil) dengan fokus otot Quadriceps dan Gluteus Maximus.',
      matcher: isLegPressExercise,
    }
  ),

  lat_pulldown: defineExerciseImage(
    'lat_pulldown',
    '/assets/aistudio/Diagram_Lat_Pulldown_dengan_Sorotan_Otot_af62d710.png',
    {
      captionTitle: 'Lat Pulldown',
      subtitle: 'Latissimus Dorsi · Rhomboids · Rear Deltoid · Mesin Lat Pulldown Kabel',
      imageAlt:
        'Ilustrasi anatomi dan teknik Lat Pulldown pada mesin kabel dua posisi (posisi awal duduk dengan lengan terentang penuh menggenggam palang di atas dan posisi puncak menarik palang ke dada atas) dengan fokus otot Latissimus Dorsi, Rhomboids, dan Rear Deltoid.',
      matcher: isLatPulldownExercise,
    }
  ),

  leg_extension: defineExerciseImage(
    'leg_extension',
    '/assets/aistudio/Diagram_Anatomi_Ekstensi_Kaki_01f82492.png',
    {
      captionTitle: 'Leg Extension',
      subtitle: 'Quadriceps (Rectus Femoris · Vastus) · Mesin Seated Leg Extension',
      imageAlt:
        'Ilustrasi anatomi dan teknik Leg Extension pada mesin ekstensi kaki duduk dua posisi (posisi awal lutut ditekuk dengan tungkai bawah di belakang bantalan roller dan posisi akhir meluruskan lutut ke depan) dengan fokus otot Quadriceps.',
      matcher: isLegExtensionExercise,
    }
  ),

  barbell_ez_biceps_curl: defineExerciseImage(
    'barbell_ez_biceps_curl',
    '/assets/aistudio/Ilustrasi_Anatomi_Gerakan_Biceps_Curl_b3fcd6c0.png',
    {
      captionTitle: 'Barbell / EZ-Bar Biceps Curl',
      subtitle: 'Biceps Brachii · Brachialis · Brachioradialis · EZ-Bar / Barbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell / EZ-Bar Biceps Curl dua posisi (posisi awal berdiri tegak lengan lurus memegang EZ-bar di depan paha dan posisi puncak menekuk siku mengangkat bar ke arah dada) dengan fokus otot Biceps Brachii dan Brachioradialis.',
      matcher: isBarbellEzBicepsCurlExercise,
    }
  ),

  cable_biceps_curl: defineExerciseImage(
    'cable_biceps_curl',
    '/assets/aistudio/Ilustrasi_Anatomi_Cable_Biceps_Curl_9fa8c54e.png',
    {
      captionTitle: 'Cable Biceps Curl',
      subtitle: 'Biceps Brachii (Tegangan Konstan) · Brachialis · Brachioradialis',
      imageAlt:
        'Ilustrasi anatomi dan teknik Cable Biceps Curl dua posisi pada mesin kabel pulley bawah (posisi awal berdiri tegak lengan lurus memegang straight bar dan posisi puncak menekuk siku mengangkat bar kabel) dengan fokus otot Biceps Brachii dan Brachioradialis.',
      matcher: isCableBicepsCurlExercise,
    }
  ),

  barbell_row: defineExerciseImage(
    'barbell_row',
    '/assets/aistudio/Ilustrasi_Anatomi_Barbell_Bent-Over_Row_710ef23e.png',
    {
      captionTitle: 'Barbell Row (Bent-Over)',
      subtitle: 'Latissimus Dorsi · Rhomboids · Trapezius · Rear Deltoid · Barbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell Row (Bent-Over Row) dua posisi (posisi awal engsel pinggul menggenggam barbell tergantung di depan tulang kering dan posisi puncak menarik bar ke arah perut bawah) dengan fokus otot Latissimus Dorsi, Rhomboids, Trapezius, dan Rear Deltoid.',
      matcher: isBarbellRowExercise,
    }
  ),

  seated_cable_row: defineExerciseImage(
    'seated_cable_row',
    '/assets/aistudio/Ilustrasi_Row_Kabel_Duduk__Posisi_Awal_dan_Tarikan_cf6cf397.png',
    {
      captionTitle: 'Seated Cable Row',
      subtitle: 'Latissimus Dorsi · Rhomboids · Trapezius Tengah · Rear Deltoid · Kabel Duduk',
      imageAlt:
        'Ilustrasi anatomi dan teknik Seated Cable Row pada mesin row kabel duduk dua posisi (posisi awal duduk tegak kaki bertumpu menggenggam pegangan V-bar dengan lengan terentang ke depan dan posisi puncak menarik pegangan kabel ke arah perut sambil meremas tulang belikat) dengan fokus otot Latissimus Dorsi, Rhomboids, Trapezius Tengah, dan Rear Deltoid.',
      matcher: isSeatedCableRowExercise,
    }
  ),

  chest_supported_row: defineExerciseImage(
    'chest_supported_row',
    '/assets/aistudio/Ilustrasi_Row_Dada__Posisi_Awal_dan_Kontraksi_074106b2.png',
    {
      captionTitle: 'Chest-Supported Row',
      subtitle: 'Latissimus Dorsi · Rhomboids · Trapezius Tengah · Rear Deltoid · Mesin Tumpuan Dada',
      imageAlt:
        'Ilustrasi anatomi dan teknik Chest-Supported Row pada mesin row tumpuan dada dua posisi (posisi awal dada bersandar stabil pada bantalan miring dengan lengan lurus menggenggam handle mesin dan posisi puncak menarik kedua handle ke samping torso sambil meremas tulang belikat) dengan fokus otot Latissimus Dorsi, Rhomboids, Trapezius Tengah, dan Rear Deltoid.',
      matcher: isChestSupportedRowExercise,
    }
  ),

  barbell_back_squat: defineExerciseImage(
    'barbell_back_squat',
    '/assets/aistudio/Ilustrasi_Anatomi_Barbell_Back_Squat_7ae2c0d0.png',
    {
      captionTitle: 'Barbell Back Squat',
      subtitle: 'Quadriceps · Gluteus Maximus · Adductors · Barbell & Squat Rack',
      imageAlt:
        'Ilustrasi anatomi dan teknik Barbell Back Squat di squat rack dua posisi (posisi awal berdiri tegak menopang barbell di punggung atas dengan kaki selebar bahu dan posisi puncak jongkok terkontrol hingga paha sejajar lantai) dengan fokus otot Quadriceps, Gluteus Maximus, dan Adductors.',
      matcher: isBarbellBackSquatExercise,
    }
  ),

  dumbbell_floor_fly: defineExerciseImage(
    'dumbbell_floor_fly',
    '/assets/aistudio/Ilustrasi_Fly_Dada_dengan_Dumbbell_f28d3492.png',
    {
      captionTitle: 'Dumbbell Chest Fly',
      subtitle: 'Pectoralis Major · Anterior Deltoid · Dumbbells & Flat Bench',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Chest Fly di flat bench dua posisi (posisi awal kedua lengan lurus mengangkat dumbbell sejajar di atas dada dan posisi peregangan membuka lengan lebar ke samping dengan siku sedikit menekuk) dengan fokus otot Pectoralis Major dan Anterior Deltoid.',
      matcher: isDumbbellChestFlyExercise,
    }
  ),

  dumbbell_goblet_squat: defineExerciseImage(
    'dumbbell_goblet_squat',
    '/assets/aistudio/Ilustrasi_Goblet_Squat_Anatomi_Otot_8eecc47d.png',
    {
      captionTitle: 'Dumbbell Goblet Squat',
      subtitle: 'Quadriceps · Gluteus Maximus · Adductors · 1 Dumbbell di Dada',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Goblet Squat dua posisi (posisi awal berdiri tegak memegang satu dumbbell vertikal di depan dada dengan kedua tangan dan posisi puncak jongkok terkontrol hingga paha sejajar lantai) dengan fokus otot Quadriceps, Gluteus Maximus, dan Adductors.',
      matcher: isDumbbellGobletSquatExercise,
    }
  ),

  dumbbell_romanian_deadlift: defineExerciseImage(
    'dumbbell_romanian_deadlift',
    '/assets/aistudio/Ilustrasi_Anatomi_Romanian_Deadlift_7bc7677e.png',
    {
      captionTitle: 'Dumbbell Romanian Deadlift (RDL)',
      subtitle: 'Hamstrings · Gluteus Maximus · Erector Spinae · Sepasang Dumbbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Romanian Deadlift (RDL) dua posisi (posisi awal berdiri tegak memegang sepasang dumbbell di depan paha dan posisi puncak hip hinge mendorong pinggul ke belakang sambil menurunkan dumbbell di depan tulang kering) dengan fokus otot Hamstrings, Gluteus Maximus, dan Erector Spinae.',
      matcher: isDumbbellRomanianDeadliftExercise,
    }
  ),

  overhead_dumbbell_triceps_extension: defineExerciseImage(
    'overhead_dumbbell_triceps_extension',
    '/assets/aistudio/Anatomi_Ekstensi_Trisep_dengan_Dumbbell_4b78c8a4.png',
    {
      captionTitle: 'Overhead Dumbbell Triceps Extension',
      subtitle: 'Triceps Brachii (Long, Lateral & Medial Head) · Dumbbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Overhead Dumbbell Triceps Extension posisi duduk di bangku dua posisi (posisi awal kedua lengan lurus di atas kepala memegang satu dumbbell dengan kedua tangan dan posisi puncak menekuk siku menurunkan dumbbell terkontrol ke belakang kepala) dengan fokus otot Triceps Brachii (Long, Lateral & Medial Head).',
      matcher: isOverheadDumbbellTricepsExtensionExercise,
    }
  ),

  dumbbell_rear_delt_fly: defineExerciseImage(
    'dumbbell_rear_delt_fly',
    '/assets/aistudio/Ilustrasi_Dumbbell_Rear_Delt_Fly_e5da025c.png',
    {
      captionTitle: 'Dumbbell Rear Delt Fly',
      subtitle: 'Posterior Deltoid · Rhomboids · Trapezius Tengah · Sepasang Dumbbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Rear Delt Fly dua posisi (posisi awal lengan menggantung ke bawah memegang sepasang dumbbell dan posisi puncak merentangkan kedua lengan ke samping bahu belakang) dengan fokus otot Posterior Deltoid, Rhomboids, dan Trapezius Tengah.',
      matcher: isDumbbellRearDeltFlyExercise,
    }
  ),

  dumbbell_pullover: defineExerciseImage(
    'dumbbell_pullover',
    '/assets/aistudio/Ilustrasi_Anatomi_Dumbbell_Pullover_72ab6ae8.png',
    {
      captionTitle: 'Dumbbell Pullover',
      subtitle: 'Latissimus Dorsi · Serratus Anterior · Pectoralis Major · 1 Dumbbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Pullover di flat bench dua posisi (posisi awal kedua lengan menahan satu dumbbell di atas dada dan posisi puncak menurunkan dumbbell terkontrol melewati belakang kepala) dengan fokus otot Latissimus Dorsi, Serratus Anterior, dan Pectoralis Major.',
      matcher: isDumbbellPulloverExercise,
    }
  ),

  dumbbell_sumo_deadlift: defineExerciseImage(
    'dumbbell_sumo_deadlift',
    '/assets/aistudio/Ilustrasi_Anatomi_Deadlift_Sumo_9c49fd8a.png',
    {
      captionTitle: 'Dumbbell Sumo Deadlift',
      subtitle: 'Gluteus Maximus · Adductors · Quadriceps · Hamstrings · Dumbbell',
      imageAlt:
        'Ilustrasi anatomi dan teknik Dumbbell Sumo Deadlift dua posisi (posisi awal berdiri tegak dengan kuda-kuda lebar memegang dumbbell di tengah kaki dan posisi puncak menurunkan pinggul serta dumbbell di antara kedua kaki) dengan fokus otot Gluteus Maximus, Adductors, Quadriceps, dan Hamstrings.',
      matcher: isDumbbellSumoDeadliftExercise,
    }
  ),

  resistance_band_lat_pulldown: defineExerciseImage(
    'resistance_band_lat_pulldown',
    '/assets/aistudio/Ilustrasi_Lat_Pulldown_dengan_Resistance_Band__1__ee07c0a0.png',
    {
      captionTitle: 'Seated Resistance Band Lat Pulldown',
      subtitle: 'Latissimus Dorsi · Rhomboids · Biceps Brachii · Resistance Band',
      imageAlt:
        'Ilustrasi anatomi dan teknik Seated Resistance Band Lat Pulldown dua posisi (posisi awal duduk tegak dengan lengan lurus ke atas menggenggam resistance band yang terkait pada palang atas dan posisi puncak menarik kedua siku ke sisi tubuh) dengan fokus otot Latissimus Dorsi, Teres Major, Rear Deltoid, dan Biceps Brachii.',
      matcher: isResistanceBandLatPulldownExercise,
    }
  ),

  sliding_hamstring_curl: defineExerciseImage(
    'sliding_hamstring_curl',
    '/assets/aistudio/Ilustrasi_Curl_Hamstring_dengan_Slider_f76088c3.png'
  ),

  bodyweight_thruster: defineExerciseImage('bodyweight_thruster', 'bodyweight_thruster.webp'),

  mountain_climbers: defineExerciseImage('mountain_climbers', 'mountain_climbers.webp', {
    exactAliasIds: ['fb-1-3'],
  }),

  bicycle_crunches: defineExerciseImage('bicycle_crunches', 'bicycle_crunches.webp', {
    exactAliasIds: ['fb-3-4', 'ul-5-4'],
  }),

  russian_twist: defineExerciseImage('russian_twist', 'russian_twist.webp', {
    exactAliasIds: ['fb-5-1', 'fb-split-5-4'],
  }),

  weighted_crunch: defineExerciseImage('weighted_crunch', 'weighted_crunch.png', {
    exactAliasIds: ['hyp-5-3'],
  }),

  pallof_press: defineExerciseImage('pallof_press', 'pallof_press.png', {
    exactAliasIds: ['js-1-4'],
  }),

  hanging_leg_raise: defineExerciseImage('hanging_leg_raise', 'hanging_leg_raise.png'),

  resistance_band_row: defineExerciseImage('resistance_band_row', 'resistance_band_row.png'),

  seated_shoulder_press: defineExerciseImage('seated_shoulder_press', 'seated_shoulder_press.png'),
};

function normalizeExactText(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveDisplayMetadata(entry: ExerciseImageRegistryEntry): ResolvedExerciseImage {
  const def = CAPABILITY_BY_ID[entry.exerciseId];
  const captionTitle = entry.captionTitle || def?.name || entry.exerciseId;
  const subtitle =
    entry.subtitle ||
    (def ? `${def.targetMuscleGroup} · ${def.equipmentLabel}` : 'Ilustrasi Gerakan');
  const imageAlt =
    entry.imageAlt ||
    `Ilustrasi anatomi dan teknik ${captionTitle}${
      def?.targetMuscleGroup ? ` dengan fokus otot ${def.targetMuscleGroup}` : ''
    }.`;

  return {
    exerciseId: entry.exerciseId,
    imageUrl: entry.imageUrl,
    imageAlt,
    captionTitle,
    subtitle,
  };
}

/**
 * Menambahkan satu atau banyak entri ilustrasi sekaligus ke Exercise Image Registry.
 * Berguna untuk registrasi massal maupun skrip/pengujian terpusat.
 */
export function registerExerciseImages(
  entries: ExerciseImageRegistryEntry[]
): Record<string, ExerciseImageRegistryEntry> {
  for (const entry of entries) {
    if (!entry || !entry.exerciseId) continue;
    EXERCISE_IMAGE_REGISTRY[entry.exerciseId] = entry;
  }
  return EXERCISE_IMAGE_REGISTRY;
}

/**
 * Mengembalikan canonical exercise ID yang terdaftar di EXERCISE_IMAGE_REGISTRY untuk
 * suatu input latihan, atau `null` jika belum memiliki ilustrasi (akan menampilkan placeholder).
 */
export function resolveRegisteredExerciseImageId(
  exercise?: ExerciseVisualLookupInput | null
): string | null {
  if (!exercise) return null;

  const allEntries = Object.values(EXERCISE_IMAGE_REGISTRY);

  // 1. Evaluasi entri yang memiliki strict matcher terlebih dahulu (mencegah variasi berbeda tertukar)
  for (const entry of allEntries) {
    if (entry.matcher && entry.matcher(exercise)) {
      return entry.exerciseId;
    }
  }

  // 2. Untuk entri baru / bulk tanpa custom matcher: cocokkan canonical ID atau alias 1-to-1 terverifikasi
  const explicitCapId = (exercise.capabilityExerciseId || '').trim();
  const directCandidates = [
    exercise.capabilityExerciseId,
    exercise.canonicalId,
    exercise.exerciseId,
    exercise.id,
  ]
    .map((val) => (val || '').trim())
    .filter(Boolean);

  for (const rawCandidate of directCandidates) {
    const exactEntry = EXERCISE_IMAGE_REGISTRY[rawCandidate];
    if (exactEntry && !exactEntry.matcher) {
      if (explicitCapId && exactEntry.exerciseId !== explicitCapId && rawCandidate !== explicitCapId) {
        continue;
      }
      return exactEntry.exerciseId;
    }

    const lowered = rawCandidate.toLowerCase();
    const verifiedAliasTarget = VERIFIED_EXACT_ID_ALIASES[lowered];
    if (verifiedAliasTarget) {
      const aliasedEntry = EXERCISE_IMAGE_REGISTRY[verifiedAliasTarget];
      if (aliasedEntry && !aliasedEntry.matcher) {
        if (explicitCapId && aliasedEntry.exerciseId !== explicitCapId && rawCandidate !== explicitCapId) {
          continue;
        }
        return aliasedEntry.exerciseId;
      }
    }

    for (const entry of allEntries) {
      if (
        !entry.matcher &&
        entry.exactAliasIds?.some((alias) => alias.toLowerCase() === lowered)
      ) {
        if (explicitCapId && entry.exerciseId !== explicitCapId && rawCandidate !== explicitCapId) {
          continue;
        }
        return entry.exerciseId;
      }
    }
  }

  // 3. Pencocokan nama persis (strict exact match ke nama resmi di Registry utama, bukan kemiripan parsial)
  const normalizedName = normalizeExactText(exercise.name || exercise.exerciseName);
  if (normalizedName) {
    for (const entry of allEntries) {
      if (entry.matcher) continue;
      const def = CAPABILITY_BY_ID[entry.exerciseId];
      if (def && normalizeExactText(def.name) === normalizedName) {
        return entry.exerciseId;
      }
    }
  }

  return null;
}

/**
 * Mengambil referensi gambar statis dari Exercise Image Registry terpusat.
 * Mengembalikan `null` jika exercise belum memiliki gambar sehingga UI menampilkan placeholder.
 */
export function getExerciseImageFromRegistry(
  exercise?: ExerciseVisualLookupInput | null
): ResolvedExerciseImage | null {
  try {
    const matchedId = resolveRegisteredExerciseImageId(exercise);
    if (!matchedId) return null;
    const entry = EXERCISE_IMAGE_REGISTRY[matchedId];
    if (!entry || !entry.imageUrl) return null;
    return resolveDisplayMetadata(entry);
  } catch {
    return null;
  }
}

export function hasRegisteredExerciseImage(
  exercise?: ExerciseVisualLookupInput | null
): boolean {
  return getExerciseImageFromRegistry(exercise) !== null;
}

export function listRegisteredExerciseImageIds(): string[] {
  return Object.keys(EXERCISE_IMAGE_REGISTRY);
}
