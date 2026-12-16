import fs from 'fs';
import path from 'path';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import {
  EXERCISE_IMAGE_ASSETS_BASE_DIR,
  EXERCISE_IMAGE_REGISTRY,
  LEGACY_EXERCISE_IMAGE_ASSETS_DIR,
  defineExerciseImage,
  getExerciseImageFromRegistry,
  hasRegisteredExerciseImage,
  listRegisteredExerciseImageIds,
  registerExerciseImages,
} from '../data/exerciseImageRegistry';
import { getExerciseImageReference } from '../data/exerciseVisualRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import { getProgressiveOverloadCatalog } from './capabilitySyncService';
import { SUBSTITUTION_EXERCISES } from './programEngine';
import type { UserProfile } from '../types';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

const rootDir = process.cwd();
const publicDir = path.join(rootDir, 'public');

// ---------------------------------------------------------------------------
// 1. Verify all 61 registered illustrations (52 aistudio + 9 /assets/exercises) exist on disk & are distinct
// ---------------------------------------------------------------------------
const registeredIds = listRegisteredExerciseImageIds();
assert(
  registeredIds.length === 61,
  `Expected 61 registered exercises (52 aistudio + 9 /assets/exercises), got ${registeredIds.length}`
);

const newStaticExerciseIds = new Set([
  'bodyweight_thruster',
  'mountain_climbers',
  'bicycle_crunches',
  'russian_twist',
  'weighted_crunch',
  'pallof_press',
  'hanging_leg_raise',
  'resistance_band_row',
  'seated_shoulder_press',
]);

const seenUrls = new Set<string>();
for (const id of registeredIds) {
  const entry = EXERCISE_IMAGE_REGISTRY[id];
  assert(Boolean(entry), `Entry exists for ${id}`);
  if (newStaticExerciseIds.has(id)) {
    assert(
      entry.imageUrl.startsWith(`${EXERCISE_IMAGE_ASSETS_BASE_DIR}/`),
      `New static asset stored in /assets/exercises/ for ${id}: ${entry.imageUrl}`
    );
  } else {
    assert(
      entry.imageUrl.startsWith(`${LEGACY_EXERCISE_IMAGE_ASSETS_DIR}/`),
      `Legacy asset path preserved in /assets/aistudio/ for ${id}: ${entry.imageUrl}`
    );
  }
  assert(!seenUrls.has(entry.imageUrl), `Distinct imageUrl for ${id}: ${entry.imageUrl}`);
  seenUrls.add(entry.imageUrl);

  const diskPath = path.join(publicDir, entry.imageUrl.replace(/^\/+/, ''));
  assert(fs.existsSync(diskPath), `Asset file exists on disk for ${id}: ${diskPath}`);
  const stat = fs.statSync(diskPath);
  assert(stat.isFile() && stat.size > 0, `Asset file is non-empty for ${id}`);

  // Also ensure public/assets/exercises directory exists for new/bulk additions
  assert(
    fs.existsSync(path.join(publicDir, EXERCISE_IMAGE_ASSETS_BASE_DIR.replace(/^\/+/, ''))),
    'public/assets/exercises directory exists'
  );
}

// ---------------------------------------------------------------------------
// 2. Verify all 6 equipment categories resolve consistently across all 3 UI pages:
//    Menu Latihan, Progressive Overload, and Profil & Kemampuan
// ---------------------------------------------------------------------------
const fullGymUser: UserProfile = {
  id: 'test-registry-user',
  name: 'Registry Tester',
  email: 'tester@startset.local',
  createdAt: '2026-04-01T00:00:00.000Z',
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-04-01',
  streakDays: 0,
  lastActiveDate: '2026-04-01',
  assessment: {
    goal: 'muscle_building',
    level: 'intermediate',
    equipment: 'full_gym',
    daysPerWeek: 4,
    preferredDuration: '45_60_min',
    physicalLimitation: 'none',
    completedAt: '2026-04-01T00:00:00.000Z',
    hasDumbbells: true,
    hasBench: true,
    hasPullUpBarAccess: true,
    hasBarbell: true,
    hasResistanceBands: true,
    specificEquipment: [
      'dumbbells',
      'barbell',
      'bench',
      'pull_up_bar',
      'resistance_bands',
      'cable_machine',
      'gym_machine',
    ],
  },
};

const pplProgram = WORKOUT_PROGRAMS.find((p) => p.id === 'split_ppl')!;
const poCatalog = getProgressiveOverloadCatalog(fullGymUser, pplProgram);
const allSubstitutions = Object.values(SUBSTITUTION_EXERCISES).flat();
const allProgramExercises = WORKOUT_PROGRAMS.flatMap((p) =>
  p.schedule.flatMap((d) => d.exercises)
);

const categorySamples: Array<{
  category: string;
  canonicalId: string;
  menuLookup?: { id?: string; canonicalId?: string; name?: string; equipment?: string };
}> = [
  // Bodyweight
  { category: 'bodyweight', canonicalId: 'push_up' },
  { category: 'bodyweight', canonicalId: 'pull_up' },
  { category: 'bodyweight', canonicalId: 'bodyweight_squat' },
  { category: 'bodyweight', canonicalId: 'plank' },
  // Dumbbell
  { category: 'dumbbell', canonicalId: 'dumbbell_bench_press' },
  { category: 'dumbbell', canonicalId: 'dumbbell_romanian_deadlift' },
  { category: 'dumbbell', canonicalId: 'dumbbell_goblet_squat' },
  // Barbell
  { category: 'barbell', canonicalId: 'barbell_bench_press' },
  { category: 'barbell', canonicalId: 'barbell_back_squat' },
  { category: 'barbell', canonicalId: 'romanian_deadlift' },
  // Machine
  { category: 'machine', canonicalId: 'machine_chest_press' },
  { category: 'machine', canonicalId: 'leg_press' },
  { category: 'machine', canonicalId: 'smith_machine_squat' },
  // Cable
  { category: 'cable', canonicalId: 'lat_pulldown' },
  { category: 'cable', canonicalId: 'cable_triceps_pushdown' },
  { category: 'cable', canonicalId: 'seated_cable_row' },
  // Resistance Band
  {
    category: 'resistance_band',
    canonicalId: 'resistance_band_lat_pulldown',
    menuLookup: allSubstitutions.find((ex) => ex.id === 'sub-band-lat-pulldown'),
  },
];

for (const sample of categorySamples) {
  const capDef = CAPABILITY_BY_ID[sample.canonicalId];
  assert(Boolean(capDef), `CAPABILITY_BY_ID contains ${sample.canonicalId}`);

  // Profil & Kemampuan lookup
  const profileImg = getExerciseImageFromRegistry({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  });
  assert(
    Boolean(profileImg?.imageUrl),
    `[${sample.category}] Profil & Kemampuan resolves image for ${sample.canonicalId}`
  );

  // Progressive Overload lookup
  const poItem = poCatalog.find(
    (item) => item.id === sample.canonicalId || item.definition?.id === sample.canonicalId
  );
  const poImg = poItem
    ? getExerciseImageFromRegistry({
        id: poItem.id,
        canonicalId: poItem.definition?.id,
        name: poItem.name,
        equipment: poItem.equipment,
      })
    : getExerciseImageFromRegistry({
        id: sample.canonicalId,
        canonicalId: sample.canonicalId,
        capabilityExerciseId: sample.canonicalId,
        name: capDef.name,
        equipment: capDef.equipmentLabel,
      });
  assert(
    poImg?.imageUrl === profileImg!.imageUrl,
    `[${sample.category}] Progressive Overload resolves exact same imageUrl as Profil & Kemampuan for ${sample.canonicalId}`
  );

  // Menu Latihan lookup (program slot, substitution slot, or adapted exercise with canonicalId)
  const menuEx =
    sample.menuLookup ||
    allProgramExercises.find((e) => e.id === sample.canonicalId) ||
    allSubstitutions.find(
      (e) =>
        e.id === sample.canonicalId ||
        e.name.toLowerCase() === capDef.name.toLowerCase()
    ) || {
      id: `slot-${sample.canonicalId}`,
      canonicalId: sample.canonicalId,
      name: capDef.name,
      equipment: capDef.equipmentLabel,
    };

  const menuImg = getExerciseImageFromRegistry({
    id: menuEx.id,
    canonicalId: (menuEx as any).canonicalId || sample.canonicalId,
    name: menuEx.name,
    equipment: menuEx.equipment,
  });
  assert(
    menuImg?.imageUrl === profileImg!.imageUrl,
    `[${sample.category}] Menu Latihan resolves exact same imageUrl for ${sample.canonicalId}`
  );

  // Compatibility wrapper getExerciseImageReference matches getExerciseImageFromRegistry
  assert(
    getExerciseImageReference({
      id: capDef.id,
      canonicalId: capDef.id,
      name: capDef.name,
      equipment: capDef.equipmentLabel,
    })?.imageUrl === profileImg!.imageUrl,
    `getExerciseImageReference delegates identically to getExerciseImageFromRegistry for ${sample.canonicalId}`
  );
}

// ---------------------------------------------------------------------------
// 3. Strict negative isolation: zero similarity-only false aliases
// ---------------------------------------------------------------------------
assert(
  getExerciseImageFromRegistry({
    id: 'sub-chinup-clean',
    name: 'Chin-Up',
    equipment: 'Pull-Up Bar',
  }) === null,
  'Chin-Up must NOT falsely alias Pull-Up illustration'
);
assert(
  getExerciseImageFromRegistry({
    id: 'sub-archer-pushup',
    canonicalId: 'push_up:archer',
    name: 'Archer Push-Up',
    equipment: 'Tanpa Alat',
  }) === null,
  'Archer Push-Up must NOT falsely alias Standard Push-Up illustration'
);
assert(
  getExerciseImageFromRegistry({
    id: 'sub-diamond-pushup',
    canonicalId: 'push_up:diamond',
    name: 'Diamond Push-Up',
    equipment: 'Tanpa Alat',
  }) === null,
  'Diamond Push-Up must NOT falsely alias Standard Push-Up illustration'
);
assert(
  getExerciseImageFromRegistry({
    id: 'sub-wall-pushup',
    name: 'Wall Push-Up',
    equipment: 'Tanpa Alat',
  }) === null,
  'Wall Push-Up must NOT falsely alias Standard Push-Up illustration'
);
assert(
  getExerciseImageFromRegistry({ id: 'dumbbell_rear_delt_fly' })?.imageUrl !==
    getExerciseImageFromRegistry({ id: 'reverse_pec_deck' })?.imageUrl &&
    getExerciseImageFromRegistry({ id: 'reverse_pec_deck' })?.imageUrl !==
      getExerciseImageFromRegistry({ id: 'pec_deck_fly' })?.imageUrl,
  'Rear Delt Fly, Reverse Pec Deck, and Pec Deck Fly remain strictly distinct'
);

// ---------------------------------------------------------------------------
// 4. Unillustrated exercises & partial inputs safely return null (placeholder mode)
// ---------------------------------------------------------------------------
const unillustratedIds = [
  'dumbbell_triceps_kickback',
  'standing_side_leg_lift',
  'dumbbell_thruster',
  'lying_leg_raise',
];
for (const unid of unillustratedIds) {
  assert(
    getExerciseImageFromRegistry({
      id: unid,
      canonicalId: unid,
      name: CAPABILITY_BY_ID[unid]?.name,
      equipment: CAPABILITY_BY_ID[unid]?.equipmentLabel,
    }) === null,
    `Unillustrated exercise ${unid} safely returns null for placeholder rendering`
  );
  assert(
    hasRegisteredExerciseImage({ id: unid }) === false,
    `hasRegisteredExerciseImage is false for ${unid}`
  );
}
assert(getExerciseImageFromRegistry(null) === null, 'Null input safely returns null');
assert(getExerciseImageFromRegistry(undefined) === null, 'Undefined input safely returns null');
assert(getExerciseImageFromRegistry({}) === null, 'Empty input safely returns null');

// ---------------------------------------------------------------------------
// 4b. Verify Sliding Floor Hamstring Curl across Menu Latihan, PO, and Profil & Kemampuan
// ---------------------------------------------------------------------------
const slidingExpectedUrl = '/assets/aistudio/Ilustrasi_Curl_Hamstring_dengan_Slider_f76088c3.png';
const slidingMenuSub = allSubstitutions.find((ex) => ex.id === 'sub-sliding-leg-curl');
assert(Boolean(slidingMenuSub), 'sub-sliding-leg-curl exists in substitution pool');
const slidingMenuImg = getExerciseImageFromRegistry({
  id: slidingMenuSub!.id,
  canonicalId: 'sliding_hamstring_curl',
  name: slidingMenuSub!.name,
  equipment: slidingMenuSub!.equipment,
});
const slidingMenuIdOnlyImg = getExerciseImageFromRegistry({
  id: 'sub-sliding-leg-curl',
  name: slidingMenuSub!.name,
  equipment: slidingMenuSub!.equipment,
});
const slidingPoItem = poCatalog.find((item) => item.id === 'sliding_hamstring_curl');
assert(Boolean(slidingPoItem), 'sliding_hamstring_curl exists in Progressive Overload catalog');
const slidingPoImg = getExerciseImageFromRegistry({
  id: slidingPoItem!.id,
  canonicalId: slidingPoItem!.definition?.id || slidingPoItem!.id,
  capabilityExerciseId: slidingPoItem!.id,
  name: slidingPoItem!.name,
  equipment: slidingPoItem!.equipment,
});
const slidingProfileCap = CAPABILITY_BY_ID['sliding_hamstring_curl'];
const slidingProfileImg = getExerciseImageFromRegistry({
  id: slidingProfileCap.id,
  canonicalId: slidingProfileCap.id,
  name: slidingProfileCap.name,
  equipment: slidingProfileCap.equipmentLabel,
});
assert(
  slidingMenuImg?.imageUrl === slidingExpectedUrl &&
    slidingMenuIdOnlyImg?.imageUrl === slidingExpectedUrl &&
    slidingPoImg?.imageUrl === slidingExpectedUrl &&
    slidingProfileImg?.imageUrl === slidingExpectedUrl,
  'Sliding Floor Hamstring Curl resolves to identical uploaded illustration across Menu Latihan, Progressive Overload, and Profil & Kemampuan'
);
assert(
  slidingProfileImg?.imageUrl !== getExerciseImageFromRegistry({ id: 'seated_leg_curl' })?.imageUrl &&
    slidingProfileImg?.imageUrl !== getExerciseImageFromRegistry({ id: 'glute_bridge' })?.imageUrl &&
    getExerciseImageFromRegistry({ id: 'lying_leg_curl', name: 'Lying Leg Curl', equipment: 'Gym Machine' }) === null &&
    getExerciseImageFromRegistry({ id: 'nordic_hamstring_curl', name: 'Nordic Hamstring Curl', equipment: 'Bodyweight' }) === null,
  'Sliding Floor Hamstring Curl stays strictly isolated from Seated Leg Curl, Lying Leg Curl, Nordic Hamstring Curl, and Glute Bridge'
);

// ---------------------------------------------------------------------------
// 4c. Verify the 4 newly added bodyweight/core exercises across Menu Latihan, PO, and Profil & Kemampuan
// ---------------------------------------------------------------------------
const fourNewCases = [
  {
    canonicalId: 'bodyweight_thruster',
    expectedUrl: '/assets/exercises/bodyweight_thruster.webp',
    menuInputs: [
      { id: 'fb-5-3', canonicalId: 'bodyweight_thruster', name: 'Dumbbell / Bodyweight Thruster (Squat to Overhead Press)', equipment: 'Matras' },
    ],
  },
  {
    canonicalId: 'mountain_climbers',
    expectedUrl: '/assets/exercises/mountain_climbers.webp',
    menuInputs: [
      { id: 'fb-1-3', canonicalId: 'mountain_climbers', name: 'Mountain Climbers Terkontrol di Lantai', equipment: 'Matras' },
      { id: 'fb-1-3', name: 'Mountain Climbers Terkontrol di Lantai', equipment: 'Matras' },
    ],
  },
  {
    canonicalId: 'bicycle_crunches',
    expectedUrl: '/assets/exercises/bicycle_crunches.webp',
    menuInputs: [
      { id: 'fb-3-4', canonicalId: 'bicycle_crunches', name: 'Bicycle Crunches Terkontrol di Matras', equipment: 'Matras' },
      { id: 'ul-5-4', name: 'Bicycle Crunches Terkontrol di Matras', equipment: 'Matras' },
    ],
  },
  {
    canonicalId: 'russian_twist',
    expectedUrl: '/assets/exercises/russian_twist.webp',
    menuInputs: [
      { id: 'fb-5-1', canonicalId: 'russian_twist', name: 'Russian Twists di Matras (Tanpa Beban / Beban Ringan)', equipment: 'Matras' },
      { id: 'fb-split-5-4', name: 'Russian Twist Terkontrol di Matras', equipment: 'Matras' },
      { id: 'sub-russian-twist', name: 'Russian Twists', equipment: 'Matras' },
    ],
  },
];

for (const testCase of fourNewCases) {
  const capDef = CAPABILITY_BY_ID[testCase.canonicalId];
  assert(Boolean(capDef), `CAPABILITY_BY_ID contains ${testCase.canonicalId}`);
  const profileImg = getExerciseImageFromRegistry({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  });
  assert(
    profileImg?.imageUrl === testCase.expectedUrl,
    `Profil & Kemampuan resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
  );

  const poItem = poCatalog.find((item) => item.id === testCase.canonicalId);
  assert(Boolean(poItem), `Progressive Overload catalog contains ${testCase.canonicalId}`);
  const poImg = getExerciseImageFromRegistry({
    id: poItem!.id,
    canonicalId: poItem!.definition?.id || poItem!.id,
    capabilityExerciseId: poItem!.id,
    name: poItem!.name,
    equipment: poItem!.equipment,
  });
  assert(
    poImg?.imageUrl === testCase.expectedUrl,
    `Progressive Overload resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
  );

  for (const menuInput of testCase.menuInputs) {
    const menuImg = getExerciseImageFromRegistry(menuInput);
    assert(
      menuImg?.imageUrl === testCase.expectedUrl,
      `Menu Latihan (${menuInput.id}) resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
    );
  }
}

// Strict negative isolation for the 4 new exercises
assert(
  getExerciseImageFromRegistry({
    id: 'fb-5-3',
    canonicalId: 'dumbbell_thruster',
    name: 'Dumbbell / Bodyweight Thruster (Squat to Overhead Press)',
    equipment: 'Dumbbells',
  }) === null,
  'Dumbbell Thruster must NOT receive Bodyweight Thruster image'
);
assert(
  getExerciseImageFromRegistry({ id: 'plank' })?.imageUrl !==
    getExerciseImageFromRegistry({ id: 'mountain_climbers' })?.imageUrl &&
    getExerciseImageFromRegistry({ id: 'lying_leg_raise' }) === null &&
    getExerciseImageFromRegistry({ id: 'sub-straight-leg-raise' }) === null,
  'Mountain Climbers, Bicycle Crunches, and Russian Twists do not bleed into Plank or Lying Leg Raise'
);

// ---------------------------------------------------------------------------
// 4d. Verify the 5 newly added core/band/barbell shoulder exercises across all 3 pages & strict isolation
// ---------------------------------------------------------------------------
const fiveNewCases = [
  {
    canonicalId: 'weighted_crunch',
    expectedUrl: '/assets/exercises/weighted_crunch.png',
    menuInputs: [
      { id: 'hyp-5-3', canonicalId: 'weighted_crunch', name: 'Weighted Crunch di Matras (Dumbbell di Dada)', equipment: 'Matras & Dumbbell Ringan' },
      { id: 'sub-weighted-crunch', name: 'Abdominal / Weighted Crunch', equipment: 'Matras' },
    ],
  },
  {
    canonicalId: 'pallof_press',
    expectedUrl: '/assets/exercises/pallof_press.png',
    menuInputs: [
      { id: 'js-1-4', canonicalId: 'pallof_press', name: 'Seated / Standing Band Pallof Press (Anti-Rotasi Tulang Belakang)', equipment: 'Matras / Resistance Band' },
      { id: 'sub-pallof-press', name: 'Pallof Press Anti-Rotasi Core (Bebas Kompresi Pinggang)', equipment: 'Matras' },
    ],
  },
  {
    canonicalId: 'hanging_leg_raise',
    expectedUrl: '/assets/exercises/hanging_leg_raise.png',
    menuInputs: [
      { id: 'sub-hanging-knee-raise', canonicalId: 'hanging_leg_raise', name: 'Hanging Knee Raise di Palang', equipment: 'Palang Tarik' },
      { id: 'sub-hanging-knee-raise', name: 'Hanging Knee Raise di Palang', equipment: 'Palang Tarik' },
      { id: 'sub-hanging-toes-bar', name: 'Hanging Leg / Knee Raise di Palang (Anti-Ekstensi Lumbar & Grip)', equipment: 'Palang Tarik' },
    ],
  },
  {
    canonicalId: 'resistance_band_row',
    expectedUrl: '/assets/exercises/resistance_band_row.png',
    menuInputs: [
      { id: 'sub-band-row', canonicalId: 'resistance_band_row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band & Matras' },
      { id: 'sub-band-row', name: 'Seated Resistance Band Row di Lantai', equipment: 'Resistance Band & Matras' },
    ],
  },
  {
    canonicalId: 'seated_shoulder_press',
    expectedUrl: '/assets/exercises/seated_shoulder_press.png',
    menuInputs: [
      { id: 'sub-barbell-ohp', canonicalId: 'seated_shoulder_press', name: 'Standing Barbell Overhead Press (OHP Strict)', equipment: 'Barbell' },
      { id: 'sub-barbell-ohp', name: 'Standing Barbell Overhead Press (OHP Strict)', equipment: 'Barbell' },
    ],
  },
];

for (const testCase of fiveNewCases) {
  const capDef = CAPABILITY_BY_ID[testCase.canonicalId];
  assert(Boolean(capDef), `CAPABILITY_BY_ID contains ${testCase.canonicalId}`);
  const profileImg = getExerciseImageFromRegistry({
    id: capDef.id,
    canonicalId: capDef.id,
    name: capDef.name,
    equipment: capDef.equipmentLabel,
  });
  assert(
    profileImg?.imageUrl === testCase.expectedUrl,
    `Profil & Kemampuan resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
  );

  const poItem = poCatalog.find((item) => item.id === testCase.canonicalId);
  assert(Boolean(poItem), `Progressive Overload catalog contains ${testCase.canonicalId}`);
  const poImg = getExerciseImageFromRegistry({
    id: poItem!.id,
    canonicalId: poItem!.definition?.id || poItem!.id,
    capabilityExerciseId: poItem!.id,
    name: poItem!.name,
    equipment: poItem!.equipment,
  });
  assert(
    poImg?.imageUrl === testCase.expectedUrl,
    `Progressive Overload resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
  );

  for (const menuInput of testCase.menuInputs) {
    const menuImg = getExerciseImageFromRegistry(menuInput);
    assert(
      menuImg?.imageUrl === testCase.expectedUrl,
      `Menu Latihan (${menuInput.id}) resolves ${testCase.canonicalId} to ${testCase.expectedUrl}`
    );
  }
}

// Strict variation isolation checks (Hanging Knee vs Lying/Straight Leg Raise; Barbell vs Machine vs Dumbbell Shoulder Press; Band Row vs Band Lat Pulldown)
assert(
  getExerciseImageFromRegistry({ id: 'seated_shoulder_press' })?.imageUrl ===
    '/assets/exercises/seated_shoulder_press.png' &&
    getExerciseImageFromRegistry({ id: 'machine_shoulder_press' })?.imageUrl ===
      '/assets/aistudio/Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171.png' &&
    getExerciseImageFromRegistry({ id: 'dumbbell_shoulder_press' })?.imageUrl ===
      '/assets/aistudio/Diagram_Anatomi_Shoulder_Press_Dumbbell_8f4ec753.png' &&
    getExerciseImageFromRegistry({ id: 'sub-machine-shoulder-press', name: 'Machine Shoulder Press', equipment: 'Gym Machine' })?.imageUrl ===
      '/assets/aistudio/Ilustrasi_Anatomi_Press_Bahu_Duduk_6c5ac171.png',
  'Barbell Shoulder Press (seated_shoulder_press), Machine Shoulder Press, and Dumbbell Shoulder Press remain strictly distinct'
);
assert(
  getExerciseImageFromRegistry({ id: 'hanging_leg_raise' })?.imageUrl ===
    '/assets/exercises/hanging_leg_raise.png' &&
    getExerciseImageFromRegistry({ id: 'lying_leg_raise', name: 'Lying Straight Leg Raise', equipment: 'Matras' }) === null &&
    getExerciseImageFromRegistry({ id: 'hanging_straight_leg_raise', name: 'Hanging Straight Leg Raise', equipment: 'Palang Tarik' }) === null &&
    getExerciseImageFromRegistry({ id: 'toes_to_bar', name: 'Toes-to-Bar', equipment: 'Palang Tarik' }) === null,
  'Hanging Knee / Leg Raise stays isolated from Lying Straight Leg Raise, standalone Hanging Straight Leg Raise, and Toes-to-Bar'
);
assert(
  getExerciseImageFromRegistry({ id: 'resistance_band_row' })?.imageUrl ===
    '/assets/exercises/resistance_band_row.png' &&
    getExerciseImageFromRegistry({ id: 'resistance_band_lat_pulldown' })?.imageUrl ===
      '/assets/aistudio/Ilustrasi_Lat_Pulldown_dengan_Resistance_Band__1__ee07c0a0.png' &&
    getExerciseImageFromRegistry({ id: 'seated_cable_row' })?.imageUrl !==
      '/assets/exercises/resistance_band_row.png' &&
    getExerciseImageFromRegistry({ id: 'inverted_row' })?.imageUrl !==
      '/assets/exercises/resistance_band_row.png',
  'Resistance Band Row stays strictly distinct from Resistance Band Lat Pulldown, Seated Cable Row, and Inverted Row'
);

// ---------------------------------------------------------------------------
// 5. Dynamic metadata derivation & bulk/1-line registration without UI edits
// ---------------------------------------------------------------------------
try {
  registerExerciseImages([
    defineExerciseImage('dumbbell_triceps_kickback', 'dumbbell_triceps_kickback.png'),
  ]);

  const resolvedDirect = getExerciseImageFromRegistry({ id: 'dumbbell_triceps_kickback' });
  assert(
    resolvedDirect?.imageUrl === '/assets/exercises/dumbbell_triceps_kickback.png',
    '1-line defineExerciseImage maps filename to /assets/exercises/<file>'
  );
  assert(
    resolvedDirect?.captionTitle === CAPABILITY_BY_ID['dumbbell_triceps_kickback'].name,
    'captionTitle automatically derives from CAPABILITY_BY_ID without metadata duplication'
  );
  assert(
    Boolean(
      resolvedDirect?.subtitle.includes(
        CAPABILITY_BY_ID['dumbbell_triceps_kickback'].targetMuscleGroup
      )
    ),
    'subtitle automatically derives from CAPABILITY_BY_ID targetMuscleGroup'
  );

  // Resolves across Menu Latihan verified 1-to-1 substitution alias, PO, and Profil & Kemampuan
  const resolvedSub = getExerciseImageFromRegistry({
    id: 'sub-db-tricep-kickback',
    name: 'Dumbbell Triceps Kickback',
    equipment: 'Dumbbells',
  });
  const resolvedPo = getExerciseImageFromRegistry({
    id: 'dumbbell_triceps_kickback',
    canonicalId: 'dumbbell_triceps_kickback',
    capabilityExerciseId: 'dumbbell_triceps_kickback',
    name: 'Dumbbell Triceps Kickback',
  });
  assert(
    resolvedSub?.imageUrl === resolvedDirect?.imageUrl &&
      resolvedPo?.imageUrl === resolvedDirect?.imageUrl,
    'Newly registered 1-line exercise resolves identically across Menu Latihan, PO, and Profil & Kemampuan'
  );
} finally {
  delete EXERCISE_IMAGE_REGISTRY['dumbbell_triceps_kickback'];
}

// ---------------------------------------------------------------------------
// 6. Verify UI wiring, placeholder rendering, zero upload UI, and no duplication
// ---------------------------------------------------------------------------
const exerciseIllustrationSrc = fs.readFileSync(
  path.join(rootDir, 'src/components/ExerciseIllustration.tsx'),
  'utf-8'
);
assert(
  exerciseIllustrationSrc.includes("from '../data/exerciseImageRegistry'") &&
    exerciseIllustrationSrc.includes('getExerciseImageFromRegistry'),
  'ExerciseIllustration.tsx consumes centralized exerciseImageRegistry.ts'
);
assert(
  !exerciseIllustrationSrc.includes('exerciseIllustrationService') &&
    !exerciseIllustrationSrc.includes('useCustomExerciseIllustrations'),
  'ExerciseIllustration.tsx does NOT import Firebase/custom illustration upload service'
);
assert(
  exerciseIllustrationSrc.includes('data-testid="exercise-illustration-placeholder"') &&
    exerciseIllustrationSrc.includes('Ilustrasi gerakan belum tersedia'),
  'ExerciseIllustration.tsx renders STARTSET placeholder when image is missing'
);
assert(
  exerciseIllustrationSrc.includes('object-contain') &&
    exerciseIllustrationSrc.includes('max-h-48 sm:max-h-56') &&
    exerciseIllustrationSrc.includes('max-h-64 sm:max-h-80'),
  'ExerciseIllustration.tsx keeps uncropped object-contain and responsive desktop/mobile sizing'
);

const profileCapabilitiesSrc = fs.readFileSync(
  path.join(rootDir, 'src/components/ProfileCapabilitiesView.tsx'),
  'utf-8'
);
assert(
  profileCapabilitiesSrc.includes('<ExerciseVisualMedia'),
  'ProfileCapabilitiesView.tsx renders illustrations via ExerciseVisualMedia'
);
const forbiddenUploadFragments = [
  'IllustrationPreviewModal',
  'IllustrationDeleteConfirmModal',
  'exerciseIllustrationService',
  'useCustomExerciseIllustrations',
  'uploadUserExerciseIllustration',
  'Tambahkan Gambar',
  'Ganti Gambar',
  'Hapus Gambar',
];
for (const frag of forbiddenUploadFragments) {
  assert(
    !profileCapabilitiesSrc.includes(frag),
    `ProfileCapabilitiesView.tsx has removed Firebase upload UI fragment: ${frag}`
  );
}

const visualRegistrySrc = fs.readFileSync(
  path.join(rootDir, 'src/data/exerciseVisualRegistry.ts'),
  'utf-8'
);
assert(
  visualRegistrySrc.includes("from './exerciseImageRegistry'") &&
    visualRegistrySrc.includes('return getExerciseImageFromRegistry(exercise);') &&
    !visualRegistrySrc.includes("'/assets/aistudio/"),
  'exerciseVisualRegistry.ts delegates to exerciseImageRegistry.ts with zero duplicated asset URLs'
);

const uiConsumers = [
  'src/components/Dashboard.tsx',
  'src/components/ProgressiveOverloadModal.tsx',
  'src/components/ProfileCapabilitiesView.tsx',
  'src/components/CapabilityRecordModal.tsx',
  'src/components/WorkoutPlayerModal.tsx',
];
for (const relPath of uiConsumers) {
  const src = fs.readFileSync(path.join(rootDir, relPath), 'utf-8');
  assert(
    !src.includes('/assets/aistudio/') && !src.includes('/assets/exercises/'),
    `${relPath} contains zero hardcoded asset URLs`
  );
}

console.log('✅ All Exercise Image Registry architecture, isolation, placeholder, and cross-page parity tests passed.');
