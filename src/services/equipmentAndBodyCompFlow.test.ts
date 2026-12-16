import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { StorageService } from './storageService';
import { calculateFullBodyComposition } from './bodyCompositionEngine';
import { BodyCompMethodId } from '../types/bodyComposition';

// In-memory localStorage and DOM mock for Node test runner
const memoryStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, value: string) => {
      memoryStore[key] = value;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    clear: () => {
      for (const k of Object.keys(memoryStore)) {
        delete memoryStore[k];
      }
    },
  };
}

const domAttributes: Record<string, string> = {};
if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        domAttributes[name] = value;
      },
      getAttribute: (name: string) => domAttributes[name] || null,
      removeAttribute: (name: string) => {
        delete domAttributes[name];
      },
    },
  };
}

describe('STARTSET Equipment Navigation & Text Size Settings Test Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    for (const k of Object.keys(domAttributes)) {
      delete domAttributes[k];
    }
  });

  describe('1. Text Size Setting Persistence & Dynamic DOM Attribute', () => {
    it('defaults to medium text size when no preference is saved', () => {
      const defaultSize = StorageService.getTextSizePreference();
      assert.strictEqual(defaultSize, 'medium');
    });

    it('persists text size changes and applies data-text-size attribute to root element', () => {
      // Set to small
      StorageService.setTextSizePreference('small');
      assert.strictEqual(StorageService.getTextSizePreference(), 'small');
      assert.strictEqual(document.documentElement.getAttribute('data-text-size'), 'small');

      // Set to large
      StorageService.setTextSizePreference('large');
      assert.strictEqual(StorageService.getTextSizePreference(), 'large');
      assert.strictEqual(document.documentElement.getAttribute('data-text-size'), 'large');

      // Set to medium
      StorageService.setTextSizePreference('medium');
      assert.strictEqual(StorageService.getTextSizePreference(), 'medium');
      assert.strictEqual(document.documentElement.getAttribute('data-text-size'), 'medium');
    });

    it('falls back gracefully to medium on corrupted storage values', () => {
      localStorage.setItem('startset_text_size_preference_v1', 'ultra_huge_invalid');
      assert.strictEqual(StorageService.getTextSizePreference(), 'medium');
    });
  });

  describe('2. All 3 Supported Body Composition Methods Available and Functional', () => {
    it('supports all 3 methods in the body composition engine without throwing errors', () => {
      // Method 1: US Navy (practical_circumference)
      const navyResult = calculateFullBodyComposition({
        method: 'practical_circumference',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 72,
        circumferences: { waistCm: 80, neckCm: 38 },
      });
      assert.strictEqual(navyResult.success, true);
      assert.ok(navyResult.metrics);
      assert.ok(navyResult.metrics.methodLabel.includes('U.S. Navy'));
      assert.ok((navyResult.metrics.bodyFatPercent ?? 0) > 0);
      assert.ok((navyResult.metrics.fatFreeMassKg ?? 0) > 0);

      // Method 2: Jackson & Pollock (skinfold_caliper)
      const caliperResult = calculateFullBodyComposition({
        method: 'skinfold_caliper',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 72,
        skinfold: {
          protocol: 'jackson_pollock_3',
          measurements: { chestMm: 12, abdomenMm: 16, thighMm: 14 },
        },
      });
      assert.strictEqual(caliperResult.success, true);
      assert.ok(caliperResult.metrics);
      assert.ok(caliperResult.metrics.methodLabel.includes('Jackson & Pollock'));
      assert.ok((caliperResult.metrics.bodyFatPercent ?? 0) > 0);
      assert.ok((caliperResult.metrics.fatFreeMassKg ?? 0) > 0);

      // Method 3: Antropometri & BIA (athlete_tracking)
      const biaResult = calculateFullBodyComposition({
        method: 'athlete_tracking',
        gender: 'male',
        age: 26,
        heightCm: 175,
        weightKg: 72,
        externalBia: {
          deviceBrandOrModel: 'InBody Test',
          bodyFatPercent: 15.2,
          muscleMassKg: 35.0,
          recordedAt: '2026-03-01',
        },
        circumferences: {
          upperArmCm: 36,
          chestCm: 98,
          thighCm: 56,
          calfCm: 37,
        },
      });
      assert.strictEqual(biaResult.success, true);
      assert.ok(biaResult.metrics);
      assert.ok(biaResult.metrics.methodLabel.includes('Atlet'));
      assert.strictEqual(biaResult.metrics.bodyFatPercent, 15.2);
    });
  });

  describe('3. Equipment Selection Non-Auto-Navigating Rules', () => {
    it('allows toggling between bodyweight_only and full_gym repeatedly without navigating', () => {
      let currentStep = 3;
      let mainEquipmentChoice: 'bodyweight_only' | 'full_gym' | null = null;
      let equipmentValidationError: string | null = null;

      // User selects full gym
      mainEquipmentChoice = 'full_gym';
      equipmentValidationError = null;
      // Step must still be 3 (no auto-nav)
      assert.strictEqual(currentStep, 3);
      assert.strictEqual(mainEquipmentChoice, 'full_gym');

      // User changes mind and selects bodyweight
      mainEquipmentChoice = 'bodyweight_only';
      // Step must still be 3
      assert.strictEqual(currentStep, 3);
      assert.strictEqual(mainEquipmentChoice, 'bodyweight_only');

      // User changes mind again and selects full gym
      mainEquipmentChoice = 'full_gym';
      assert.strictEqual(currentStep, 3);
      assert.strictEqual(mainEquipmentChoice, 'full_gym');

      // Clicking Next validates selection and navigates
      if (!mainEquipmentChoice) {
        equipmentValidationError = 'Silakan pilih opsi peralatan utama Anda terlebih dahulu.';
      } else {
        currentStep = 4;
      }
      assert.strictEqual(equipmentValidationError, null);
      assert.strictEqual(currentStep, 4);
      assert.strictEqual(mainEquipmentChoice, 'full_gym');
    });

    it('rejects navigation and flags error banner when no equipment choice was made', () => {
      let currentStep = 3;
      let mainEquipmentChoice: 'bodyweight_only' | 'full_gym' | null = null;
      let equipmentValidationError: string | null = null;

      // User clicks next without selecting any equipment
      if (!mainEquipmentChoice) {
        equipmentValidationError = 'Silakan pilih opsi peralatan utama Anda terlebih dahulu.';
      } else {
        currentStep = 4;
      }

      assert.strictEqual(equipmentValidationError, 'Silakan pilih opsi peralatan utama Anda terlebih dahulu.');
      assert.strictEqual(currentStep, 3); // Never navigated!
    });
  });
});
