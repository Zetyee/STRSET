import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readComponent = (filename: string) =>
  fs.readFileSync(path.resolve(process.cwd(), 'src/components', filename), 'utf8');

describe('Global UI Simplification & Lihat Panduan Guide Modal', () => {
  it('defines ExerciseGuideModal with all 5 structured sections and both exercise and warm-up support', () => {
    const guideSrc = readComponent('ExerciseGuideModal.tsx');

    // All 5 required sections and test IDs
    const requiredSections = [
      { testId: 'guide-section-posisi-awal', labelId: 'Posisi Awal' },
      { testId: 'guide-section-cara-gerakan', labelId: 'Cara Melakukan Gerakan' },
      { testId: 'guide-section-teknik-benar', labelId: 'Teknik yang Benar' },
      { testId: 'guide-section-kesalahan-umum', labelId: 'Kesalahan Umum' },
      { testId: 'guide-section-tips-penting', labelId: 'Tips Penting' },
    ];

    for (const sec of requiredSections) {
      assert.ok(
        guideSrc.includes(`data-testid="${sec.testId}"`),
        `ExerciseGuideModal must include data-testid="${sec.testId}"`
      );
      assert.ok(
        guideSrc.includes(sec.labelId),
        `ExerciseGuideModal must include section label "${sec.labelId}"`
      );
    }

    assert.ok(guideSrc.includes('data-testid="exercise-guide-modal"'));
    assert.ok(guideSrc.includes('isWarmup?: boolean'));
    assert.ok(guideSrc.includes('getExerciseVisual(exercise)'));
    assert.ok(guideSrc.includes('createPortal('));
  });

  it('keeps ExerciseIllustration clean with ExerciseVisualMedia, registry lookup, and Lihat Panduan button', () => {
    const src = readComponent('ExerciseIllustration.tsx');

    assert.ok(src.includes('getExerciseImageFromRegistry'));
    assert.ok(src.includes('getExerciseVisual'));
    assert.ok(src.includes('<ExerciseVisualMedia'));
    assert.ok(src.includes('data-testid="lihat-panduan-btn"'));
    assert.ok(src.includes('<span>Lihat Panduan</span>'));
    assert.ok(src.includes('<ExerciseGuideModal'));

    // Ensure verbose inline step/form prose blocks were removed from the default card
    assert.ok(!src.includes('Posisi Awal (Step 1)'));
    assert.ok(!src.includes('Fase Gerakan (Step 2)'));
  });

  it('integrates Lihat Panduan and ExerciseGuideModal across all primary workout and capability views', () => {
    const workoutPlayer = readComponent('WorkoutPlayerModal.tsx');
    const dashboard = readComponent('Dashboard.tsx');
    const capabilities = readComponent('ProfileCapabilitiesView.tsx');
    const overload = readComponent('ProgressiveOverloadModal.tsx');
    const capabilityModal = readComponent('CapabilityRecordModal.tsx');
    const libraryModal = readComponent('ExerciseLibraryModal.tsx');

    // Direct ExerciseGuideModal consumers
    for (const [name, content] of [
      ['WorkoutPlayerModal.tsx', workoutPlayer],
      ['Dashboard.tsx', dashboard],
      ['ProfileCapabilitiesView.tsx', capabilities],
      ['ProgressiveOverloadModal.tsx', overload],
      ['CapabilityRecordModal.tsx', capabilityModal],
    ] as const) {
      assert.ok(
        content.includes('<ExerciseGuideModal'),
        `${name} must render <ExerciseGuideModal`
      );
    }

    // Views with explicit Lihat Panduan triggers
    for (const [name, content] of [
      ['WorkoutPlayerModal.tsx', workoutPlayer],
      ['Dashboard.tsx', dashboard],
      ['ProfileCapabilitiesView.tsx', capabilities],
      ['ProgressiveOverloadModal.tsx', overload],
      ['CapabilityRecordModal.tsx', capabilityModal],
    ] as const) {
      assert.ok(
        content.includes('data-testid="lihat-panduan-btn"'),
        `${name} must expose data-testid="lihat-panduan-btn"`
      );
      assert.ok(
        content.includes('Lihat Panduan'),
        `${name} must expose "Lihat Panduan" label`
      );
    }

    // Library delegates to ExerciseIllustration (which provides Lihat Panduan + ExerciseGuideModal)
    assert.ok(libraryModal.includes('<ExerciseIllustration'));

    // Preserve single-scroll layout contract on WorkoutPlayerModal
    assert.ok(workoutPlayer.includes('data-testid="workout-player-fullscreen"'));
    assert.ok(workoutPlayer.includes('data-testid="workout-player-scroll-container"'));
    assert.ok(workoutPlayer.includes('data-testid="workout-player-footer"'));
  });

  it('preserves critical safety, medical, privacy, and validation copy in minimalist form', () => {
    const workoutPlayer = readComponent('WorkoutPlayerModal.tsx');
    const cameraScanner = readComponent('CameraFoodScannerPanel.tsx');
    const bodyComp = readComponent('BodyCompositionModal.tsx');
    const onboarding = readComponent('OnboardingFlow.tsx');
    const editProfile = readComponent('EditProfileModal.tsx');

    // Safety warnings & non-clinical / zero-retention notices remain intact
    assert.ok(workoutPlayer.includes('unfilledWeightWarning'));
    assert.ok(
      cameraScanner.includes('Not saved to storage') ||
        cameraScanner.toLowerCase().includes('tidak disimpan')
    );
    assert.ok(bodyComp.includes('Navy') || bodyComp.includes('non-clinical') || bodyComp.includes('estimasi'));
    assert.ok(onboarding.includes('furniture') || onboarding.includes('furnitur'));
    assert.ok(editProfile.includes('halalPriority'));
    assert.ok(editProfile.includes('foodAllergies'));
  });
});
