import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_CAPABILITY_EXERCISES,
  BODYWEIGHT_CAPABILITY_EXERCISES,
  DUMBBELL_CAPABILITY_EXERCISES,
  GYM_MACHINE_CAPABILITY_EXERCISES,
} from '../data/capabilitiesRegistry';
import { GYM_ASSESSMENT_EXERCISES } from '../data/gymAssessmentExercises';
import { EXERCISE_IMAGE_REGISTRY, getExerciseImageFromRegistry } from '../data/exerciseImageRegistry';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import {
  buildVisibleCapabilitiesForProfileView,
  getEffectiveCapabilities,
  getProgressiveOverloadCatalog,
} from './capabilitySyncService';
import { adaptProgramToUser } from './programEngine';
import { AvailableEquipment, UserProfile } from '../types';

console.log('=== DATA KAPABILITAS 65 MOVEMENTS & UI PARITY AUDIT ===');

const rootDir = process.cwd();

// 1. Canonical 65-movement source of truth verification
assert.equal(ALL_CAPABILITY_EXERCISES.length, 65, 'ALL_CAPABILITY_EXERCISES must have exactly 65 main exercises');
assert.equal(BODYWEIGHT_CAPABILITY_EXERCISES.length, 22, 'Bodyweight category must have 22 exercises');
assert.equal(DUMBBELL_CAPABILITY_EXERCISES.length, 15, 'Dumbbell category must have 15 exercises');
assert.equal(GYM_MACHINE_CAPABILITY_EXERCISES.length, 28, 'Gym & Machine category must have 28 exercises');

const uniqueIds = new Set(ALL_CAPABILITY_EXERCISES.map((ex) => ex.id));
assert.equal(uniqueIds.size, 65, 'All 65 main capability IDs must be unique');

// Assessment catalog remains untouched at 44 exercises
assert.equal(GYM_ASSESSMENT_EXERCISES.length, 44, 'GYM_ASSESSMENT_EXERCISES must remain untouched at 44 exercises');

// 2. Verify default Data Kapabilitas visibility shows ALL 65 main movements for EVERY user equipment tier
const equipmentProfiles: AvailableEquipment[] = [
  'bodyweight_only',
  'home_dumbbells',
  'resistance_bands',
  'full_gym',
];

for (const eq of equipmentProfiles) {
  const user: UserProfile = {
    id: `audit-cap-65-${eq}`,
    name: 'Audit Member',
    email: 'audit@startset.app',
    createdAt: '2026-12-01T00:00:00.000Z',
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: '2026-12-01',
    streakDays: 0,
    lastActiveDate: '2026-12-01',
    assessment: {
      goal: 'muscle_building',
      level: 'intermediate',
      trainingExperience: '1_to_2y',
      daysPerWeek: 4,
      preferredDuration: '30_45_min',
      equipment: eq,
      hasDumbbells: eq === 'home_dumbbells' || eq === 'full_gym',
      hasBench: eq === 'full_gym',
      hasBarbell: eq === 'full_gym',
      hasPullUpBarAccess: eq === 'full_gym',
      complaints: [],
      hasNoComplaints: true,
      physicalLimitation: 'none',
      isCompleted: true,
    },
  };

  const eff = getEffectiveCapabilities(user);
  const allTab = buildVisibleCapabilitiesForProfileView({
    user,
    activeProgram: null,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: false,
    activeTab: 'all',
    statusFilter: 'all',
    searchQuery: '',
  });

  assert.equal(
    allTab.filteredExercises.length,
    65,
    `Default "Semua Kategori" must return 65 movements for ${eq} (got ${allTab.filteredExercises.length})`
  );

  for (const expectedDef of ALL_CAPABILITY_EXERCISES) {
    assert.ok(
      allTab.filteredExercises.some((item) => item.id === expectedDef.id),
      `Missing exercise "${expectedDef.id}" in Data Kapabilitas default view for ${eq}`
    );
  }

  // Category tabs match 22 / 15 / 28 / 12
  const bwTab = buildVisibleCapabilitiesForProfileView({
    user,
    activeProgram: null,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: false,
    activeTab: 'bodyweight',
    statusFilter: 'all',
    searchQuery: '',
  });
  assert.equal(bwTab.filteredExercises.length, 22, `Tab Bodyweight must show 22 movements for ${eq}`);

  const dbTab = buildVisibleCapabilitiesForProfileView({
    user,
    activeProgram: null,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: false,
    activeTab: 'dumbbell',
    statusFilter: 'all',
    searchQuery: '',
  });
  assert.equal(dbTab.filteredExercises.length, 15, `Tab Dumbbell must show 15 movements for ${eq}`);

  const gymTab = buildVisibleCapabilitiesForProfileView({
    user,
    activeProgram: null,
    effectiveCapabilities: eff,
    filterMyEquipmentOnly: false,
    activeTab: 'gym_machine',
    statusFilter: 'all',
    searchQuery: '',
  });
  assert.equal(gymTab.filteredExercises.length, 28, `Tab Gym & Machine must show 28 movements for ${eq}`);
  assert.equal(
    bwTab.filteredExercises.length + dbTab.filteredExercises.length + gymTab.filteredExercises.length,
    65,
    `Category tabs (22 + 15 + 28) must total 65 for ${eq}`
  );
  assert.equal(allTab.hasWarmupMobilityInActiveProgram, false, `Warmup mobility tab is disabled under Single Source of Truth (65) for ${eq}`);

  // Progressive Overload & Menu Latihan parity check
  const hypProg = WORKOUT_PROGRAMS[0];
  const poCatalog = getProgressiveOverloadCatalog(user, hypProg);
  const poCapIds = new Set(poCatalog.map((item) => item.id));
  for (const def of ALL_CAPABILITY_EXERCISES) {
    assert.ok(poCapIds.has(def.id), `Progressive Overload catalog must include "${def.id}"`);
  }

  const { adaptedProgram } = adaptProgramToUser(hypProg, user);
  for (const day of adaptedProgram.schedule) {
    if (day.isRestDay) continue;
    for (const ex of day.exercises) {
      assert.ok(
        ex.capabilityExerciseId && uniqueIds.has(ex.capabilityExerciseId),
        `Menu Latihan exercise "${ex.name}" (${ex.capabilityExerciseId}) must exist in the 65-movement capability catalog`
      );
    }
  }
}

// 3. Exercises without static illustration must still appear in Data Kapabilitas (never hidden)
const imagelessExercises = ALL_CAPABILITY_EXERCISES.filter((ex) => !EXERCISE_IMAGE_REGISTRY[ex.id]);
assert.equal(imagelessExercises.length, 4, 'Expected 4 exercises without static illustrations in registry');
for (const ex of imagelessExercises) {
  assert.equal(
    getExerciseImageFromRegistry({ id: ex.id, canonicalId: ex.id, name: ex.name }),
    null,
    `${ex.id} maps to null image so ExerciseVisualMedia renders placeholder cleanly`
  );
}

// 4. Static UI code checks for ProfileCapabilitiesView.tsx & CapabilityRecordModal.tsx
const profileViewSrc = fs.readFileSync(path.join(rootDir, 'src/components/ProfileCapabilitiesView.tsx'), 'utf-8');
assert.ok(
  profileViewSrc.includes('data-testid="capabilities-registry-count"') &&
    profileViewSrc.includes('filteredExercises.length') &&
    profileViewSrc.includes('tabCounts.bodyweight') &&
    profileViewSrc.includes('tabCounts.dumbbell') &&
    profileViewSrc.includes('tabCounts.gym_machine'),
  'ProfileCapabilitiesView.tsx computes and renders dynamic counters from filteredExercises & tabCounts'
);
assert.ok(
  !profileViewSrc.includes('GYM_ASSESSMENT_EXERCISES'),
  'ProfileCapabilitiesView.tsx must NOT use the 44-exercise GYM_ASSESSMENT_EXERCISES catalog'
);
assert.ok(
  profileViewSrc.includes('data-testid="capability-card"'),
  'ProfileCapabilitiesView.tsx labels capability cards for UI inspection'
);

const modalSrc = fs.readFileSync(path.join(rootDir, 'src/components/CapabilityRecordModal.tsx'), 'utf-8');
const hookPos = modalSrc.indexOf('useState<CapabilityCategory>');
const earlyReturnPos = modalSrc.indexOf('if (!isOpen) return null;');
assert.ok(
  hookPos !== -1 && earlyReturnPos !== -1 && earlyReturnPos > hookPos,
  'CapabilityRecordModal.tsx keeps all React hooks before early return if (!isOpen) return null'
);
assert.ok(
  modalSrc.includes('ALL_CAPABILITY_EXERCISES.filter((ex) => ex.category === selectedCategory)'),
  'CapabilityRecordModal.tsx exposes all 65 ALL_CAPABILITY_EXERCISES across the 3 categories'
);

console.log('✅ PASS: All 65 Data Kapabilitas exercises, category counts (22/15/28), modal hook safety, and cross-view sync verified!');
