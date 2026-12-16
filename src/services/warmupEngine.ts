import {
  WarmupExercise,
  WorkoutDay,
  SpecificEquipment,
  BodyComplaintLocation,
  FitnessGoal,
} from '../types';
import {
  CAPABILITY_BY_ID,
  WARMUP_MOBILITY_CAPABILITY_EXERCISES,
  ExerciseCapabilityDefinition,
} from '../data/capabilitiesRegistry';

// ============================================================================
// STARTSET WARM-UP ENGINE — SINGLE SOURCE OF TRUTH (65 OFFICIAL EXERCISES)
// All warm-up movements are derived exclusively from ALL_CAPABILITY_EXERCISES.
// Zero exercises outside the 65 official capability catalog are permitted.
// ============================================================================

export const WARMUP_EXERCISE_LIBRARY: Record<string, WarmupExercise> = {
  glute_bridge: {
    id: 'warmup-65-glute_bridge',
    capabilityExerciseId: 'glute_bridge',
    name: 'Glute Bridge (Aktivasi Panggul)',
    targetArea: 'Gluteus Maximus, Hamstrings, Pinggul',
    purpose: 'Membangunkan aktivasi bokong dan melumasi panggul sebelum sesi latihan utama.',
    reps: '10-12 repetisi (tahan 1-2 detik di puncak)',
    coachingCue: 'Tekan tumit ke lantai, angkat pinggul hingga lurus netral dan remas bokong tanpa melengkungkan pinggang.',
    movementPattern: 'hinge',
    contraindicatedBodyParts: [],
    lowImpactAlternative: 'Glute Bridge (Rentang Gerak Ringan)',
    equipment: 'Matras',
  },
  standing_side_leg_lift: {
    id: 'warmup-65-standing_side_leg_lift',
    capabilityExerciseId: 'standing_side_leg_lift',
    name: 'Standing Side Leg Lifts (Hip Abduction)',
    targetArea: 'Gluteus Medius & Stabilisator Panggul',
    purpose: 'Mengaktifkan stabilisator pinggul samping dan menaikkan sirkulasi tungkai tanpa hentakan.',
    reps: '10 per sisi',
    coachingCue: 'Berdiri tegak stabil, angkat kaki ke samping terkendali tanpa memiringkan pinggul.',
    movementPattern: 'isolation',
    contraindicatedBodyParts: ['pinggul'],
    lowImpactAlternative: 'Glute Bridge (Aktivasi Panggul)',
    equipment: 'Tanpa Alat',
  },
  bodyweight_squat: {
    id: 'warmup-65-bodyweight_squat',
    capabilityExerciseId: 'bodyweight_squat',
    name: 'Bodyweight Squat Terkontrol',
    targetArea: 'Quadriceps, Glutes, Pergelangan Kaki & Lutut',
    purpose: 'Melumasi sendi lutut dan pinggul dengan pola squat ringan sebelum set inti.',
    reps: '10 repetisi pelan',
    coachingCue: 'Turunkan pinggul perlahan dengan dada tegak dan tumit menapak penuh, dorong naik halus.',
    movementPattern: 'squat',
    contraindicatedBodyParts: ['lutut'],
    lowImpactAlternative: 'Glute Bridge (Aktivasi Panggul)',
    equipment: 'Lantai Rata',
  },
  bodyweight_rdl_hinge: {
    id: 'warmup-65-bodyweight_rdl_hinge',
    capabilityExerciseId: 'bodyweight_rdl_hinge',
    name: 'Single-Leg RDL & Bodyweight Hip Hinge',
    targetArea: 'Hamstrings, Glutes, & Stabilizer Pinggul',
    purpose: 'Memanaskan rantai posterior tubuh dan pola engsel panggul sebelum latihan beban.',
    reps: '8 repetisi per sisi',
    coachingCue: 'Dorong panggul ke belakang dengan punggung rata dan lutut sedikit rileks.',
    movementPattern: 'hinge',
    contraindicatedBodyParts: ['punggung_bawah'],
    lowImpactAlternative: 'Glute Bridge (Aktivasi Panggul)',
    equipment: 'Lantai Rata',
  },
  plank: {
    id: 'warmup-65-plank',
    capabilityExerciseId: 'plank',
    name: 'Forearm Plank (Siku di Lantai)',
    targetArea: 'Transversus Abdominis & Stabilizer Inti',
    purpose: 'Mengaktifkan penguncian otot inti tubuh sebelum melakukan gerakan compound utama.',
    durationSeconds: 30,
    coachingCue: 'Tumpu pada lengan bawah, kunci otot perut dan bokong membentuk garis lurus netral.',
    movementPattern: 'core',
    contraindicatedBodyParts: ['punggung_bawah'],
    lowImpactAlternative: 'Pallof Press (Anti-Rotasi Core)',
    equipment: 'Matras',
  },
  lying_leg_raise: {
    id: 'warmup-65-lying_leg_raise',
    capabilityExerciseId: 'lying_leg_raise',
    name: 'Lying Straight Leg Raise',
    targetArea: 'Core Bawah & Fleksor Panggul',
    purpose: 'Mengaktifkan otot inti bagian bawah dan kontrol panggul tanpa menekan tulang belakang.',
    reps: '8-10 repetisi pelan',
    coachingCue: 'Tekan pinggang bawah rata ke matras, angkat kedua kaki lurus terkendali lalu turunkan pelan.',
    movementPattern: 'core',
    contraindicatedBodyParts: [],
    lowImpactAlternative: 'Pallof Press (Anti-Rotasi Core)',
    equipment: 'Matras',
  },
  pallof_press: {
    id: 'warmup-65-pallof_press',
    capabilityExerciseId: 'pallof_press',
    name: 'Pallof Press (Anti-Rotasi Core)',
    targetArea: 'Deep Core, Obliques, & Stabilitas Tulang Belakang',
    purpose: 'Mengaktifkan stabilitas anti-rotasi inti tubuh secara aman tanpa beban aksial.',
    reps: '8-10 repetisi per sisi',
    coachingCue: 'Dorong kedua tangan lurus ke depan dada sambil menahan torso tetap netral dan stabil.',
    movementPattern: 'core',
    contraindicatedBodyParts: [],
    lowImpactAlternative: 'Lying Straight Leg Raise',
    equipment: 'Matras',
  },
  inverted_row: {
    id: 'warmup-65-inverted_row',
    capabilityExerciseId: 'inverted_row',
    name: 'Bent-Knee Inverted Row (Kaki Ditekuk)',
    targetArea: 'Belikat, Punggung Tengah, & Bahu Belakang',
    purpose: 'Mengaktifkan otot penarik belikat sebelum latihan tarikan atau dorongan berat.',
    reps: '8-10 repetisi ringan',
    coachingCue: 'Tarik dada perlahan ke arah palang dengan merapatkan belikat tanpa mengayunkan pinggul.',
    movementPattern: 'horizontal_pull',
    contraindicatedBodyParts: ['punggung_bawah'],
    lowImpactAlternative: 'Pallof Press (Anti-Rotasi Core)',
    equipment: 'Palang Rendah',
  },
  resistance_band_row: {
    id: 'warmup-65-resistance_band_row',
    capabilityExerciseId: 'resistance_band_row',
    name: 'Resistance Band Row',
    targetArea: 'Punggung Tengah, Rhomboids, & Bahu Belakang',
    purpose: 'Aktivasi belikat dan punggung atas dengan resistensi elastis ringan.',
    reps: '12 repetisi pelan',
    coachingCue: 'Tarik kedua pegangan band ke arah perut dengan dada tegap dan remas belikat 1 detik.',
    movementPattern: 'horizontal_pull',
    contraindicatedBodyParts: [],
    lowImpactAlternative: 'Bent-Knee Inverted Row (Kaki Ditekuk)',
    equipment: 'Resistance Band',
  },
  push_up: {
    id: 'warmup-65-push_up',
    capabilityExerciseId: 'push_up',
    name: 'Standard Floor Push-Up',
    targetArea: 'Dada, Bahu Depan, & Stabilitas Skapula',
    purpose: 'Memanaskan sendi bahu, dada, dan pergelangan tangan sebelum latihan dorong.',
    reps: '8 repetisi ringan',
    coachingCue: 'Turunkan dada terkontrol dan dorong naik halus tanpa memaksakan kelelahan.',
    movementPattern: 'horizontal_push',
    contraindicatedBodyParts: ['pergelangan_tangan'],
    lowImpactAlternative: 'Pallof Press (Anti-Rotasi Core)',
    equipment: 'Matras',
  },
  pike_push_up: {
    id: 'warmup-65-pike_push_up',
    capabilityExerciseId: 'pike_push_up',
    name: 'Pike Push-Up di Lantai',
    targetArea: 'Bahu Depan, Skapula, & Trisep',
    purpose: 'Mempersiapkan stabilitas bahu overhead sebelum menekan beban vertikal.',
    reps: '6-8 repetisi ringan',
    coachingCue: 'Bentuk huruf V terbalik, turunkan kepala perlahan dan jaga bahu stabil menjauhi telinga.',
    movementPattern: 'vertical_push',
    contraindicatedBodyParts: ['bahu', 'pergelangan_tangan'],
    lowImpactAlternative: 'Pallof Press (Anti-Rotasi Core)',
    equipment: 'Matras',
  },
};

export const WARMUP_MOBILITY_REGISTRY: {
  sessionWarmups: Record<string, WarmupExercise>;
  separatedCapabilities: ExerciseCapabilityDefinition[];
} = {
  sessionWarmups: WARMUP_EXERCISE_LIBRARY,
  separatedCapabilities: WARMUP_MOBILITY_CAPABILITY_EXERCISES,
};

function isWarmupItemEligible(
  item: WarmupExercise,
  userTools: SpecificEquipment[],
  activeComplaints: BodyComplaintLocation[]
): boolean {
  const capId = item.capabilityExerciseId;
  if (!capId || !CAPABILITY_BY_ID[capId]) return false;

  const def = CAPABILITY_BY_ID[capId];
  if (def.requiresEquipment && def.requiresEquipment.length > 0) {
    const satisfied = def.requiresEquipment.every(
      (req) => req === 'bodyweight' || req === 'mat' || userTools.includes(req as SpecificEquipment)
    );
    if (!satisfied) return false;
  }

  if (item.contraindicatedBodyParts?.some((loc) => activeComplaints.includes(loc))) {
    return false;
  }

  return true;
}

// ============================================================================
// DYNAMIC WARM-UP ROUTINE GENERATOR
// Crafts a tailored 3-5 exercise sequence strictly from the 65 official catalog.
// Returns [] if zero safe catalog warm-ups remain after injury/equipment filters.
// ============================================================================

export function generateWarmupRoutine(
  workoutDay: WorkoutDay,
  userTools: SpecificEquipment[],
  activeComplaints: BodyComplaintLocation[],
  _goal?: FitnessGoal
): WarmupExercise[] {
  if (workoutDay.isRestDay) {
    return [];
  }

  const focusLower = (workoutDay.focus + ' ' + workoutDay.title).toLowerCase();
  const exPatterns = new Set(workoutDay.exercises.map((e) => e.movementPattern || 'horizontal_push'));
  const routine: WarmupExercise[] = [];

  const addIfEligible = (itemKey: string) => {
    const candidate = WARMUP_EXERCISE_LIBRARY[itemKey];
    if (!candidate) return;
    if (routine.some((r) => r.capabilityExerciseId === candidate.capabilityExerciseId)) return;
    if (!isWarmupItemEligible(candidate, userTools, activeComplaints)) return;
    routine.push(candidate);
  };

  const isPushDominant =
    focusLower.includes('push') ||
    focusLower.includes('dada') ||
    focusLower.includes('bahu') ||
    focusLower.includes('triceps') ||
    exPatterns.has('horizontal_push') ||
    exPatterns.has('vertical_push');

  const isPullDominant =
    focusLower.includes('pull') ||
    focusLower.includes('punggung') ||
    focusLower.includes('lats') ||
    focusLower.includes('bisep') ||
    exPatterns.has('horizontal_pull') ||
    exPatterns.has('vertical_pull');

  const isLegDominant =
    focusLower.includes('leg') ||
    focusLower.includes('kaki') ||
    focusLower.includes('paha') ||
    focusLower.includes('squat') ||
    focusLower.includes('glute') ||
    exPatterns.has('squat') ||
    exPatterns.has('hinge') ||
    exPatterns.has('lunge');

  // Always start with general safe activation when eligible
  addIfEligible('glute_bridge');
  addIfEligible('standing_side_leg_lift');

  if (isPushDominant && !isLegDominant && !isPullDominant) {
    addIfEligible('push_up');
    addIfEligible('pike_push_up');
    addIfEligible('pallof_press');
    addIfEligible('plank');
  } else if (isPullDominant && !isLegDominant && !isPushDominant) {
    addIfEligible('resistance_band_row');
    addIfEligible('inverted_row');
    addIfEligible('pallof_press');
    addIfEligible('lying_leg_raise');
  } else if (isLegDominant && !isPushDominant && !isPullDominant) {
    addIfEligible('bodyweight_squat');
    addIfEligible('bodyweight_rdl_hinge');
    addIfEligible('lying_leg_raise');
    addIfEligible('plank');
  } else {
    addIfEligible('bodyweight_squat');
    addIfEligible('push_up');
    addIfEligible('resistance_band_row');
    addIfEligible('pallof_press');
  }

  const fallbackOrder = [
    'pallof_press',
    'lying_leg_raise',
    'glute_bridge',
    'standing_side_leg_lift',
    'plank',
    'bodyweight_rdl_hinge',
    'inverted_row',
  ];

  for (const key of fallbackOrder) {
    if (routine.length >= 4) break;
    addIfEligible(key);
  }

  return routine.slice(0, 5);
}

// ============================================================================
// HELPER: Format Warm-up Educational Cue & Ramp-up sets
// ============================================================================
export function getWarmupCoachingSummary(routine: WarmupExercise[], goal?: FitnessGoal): string {
  const count = routine.length;
  if (count === 0) {
    return 'Gerakan pemanasan belum tersedia untuk kondisi alat dan keluhan sendi saat ini.';
  }
  let text = `Rangkaian ${count} gerakan pemanasan dari katalog resmi ini dirancang untuk menaikkan suhu inti tubuh dan mengaktifkan otot stabilizer sebelum set kerja.`;

  if (goal === 'muscle_building' || goal === 'general_wellness') {
    text += ' Tips Progresif: Untuk gerakan compound utama pertama Anda, disarankan melakukan 1–2 set pemanasan bertahap (50% beban kerja) sebelum masuk ke set inti.';
  }

  return text;
}
