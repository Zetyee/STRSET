import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('Global Section Container Audit & Refinement', () => {
  it('contains previously bare page headers inside ss-card-primary / ss-card-secondary surfaces', () => {
    const progress = read('src/components/ProgressOverviewView.tsx');
    assert.ok(progress.includes('ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-5 py-4 sm:px-6 sm:py-5'));

    const winRate = read('src/components/WinRateView.tsx');
    assert.ok(winRate.includes('ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-5 py-4 sm:px-6 sm:py-5'));

    const plan = read('src/components/PlanSelectionScreen.tsx');
    assert.ok(plan.includes('ss-card-secondary rounded-2xl bg-white dark:bg-[#111D35] px-5 py-5 sm:px-8 sm:py-6'));
  });

  it('unifies Dashboard Quick Access header and frames Quick Information toolbar cleanly', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(dashboard.includes('data-testid="quick-access-panel"\n              className="ss-card-primary rounded-2xl'));
    assert.ok(dashboard.includes('ss-divider-b px-4 py-3.5 sm:px-5 sm:py-4'));
    assert.ok(dashboard.includes('ss-card-secondary rounded-2xl bg-white dark:bg-[#111D35] px-4 py-3 sm:px-5 sm:py-3.5'));
    // Preserves compact Greeting Card & Horizontal Weekly Schedule
    assert.ok(dashboard.includes('ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-4 py-2.5 sm:px-5 sm:py-3.5'));
  });

  it('structures all previously open sections in ProfileCapabilitiesView with clear 3-tier hierarchy', () => {
    const profile = read('src/components/ProfileCapabilitiesView.tsx');
    const primaryCount = (profile.match(/ss-card-primary/g) || []).length;
    const secondaryCount = (profile.match(/ss-card-secondary/g) || []).length;
    const dividerCount = (profile.match(/ss-divider-b/g) || []).length;
    assert.ok(primaryCount >= 4, `Expected >=4 ss-card-primary sections in ProfileCapabilitiesView, found ${primaryCount}`);
    assert.ok(secondaryCount >= 2, `Expected >=2 ss-card-secondary sections in ProfileCapabilitiesView, found ${secondaryCount}`);
    assert.ok(dividerCount >= 2, `Expected >=2 ss-divider-b internal separators in ProfileCapabilitiesView, found ${dividerCount}`);
    assert.ok(!profile.includes('(Open, borderless)'));
    assert.ok(!profile.includes('(Open section, no wrapper card)'));
  });

  it('eliminates generic border-slate-* tokens on audited modal shells and keeps ExerciseLibrary divider', () => {
    for (const file of [
      'src/components/ProgressiveOverloadModal.tsx',
      'src/components/MealTrackerModal.tsx',
      'src/components/PremiumUpgradeModal.tsx',
      'src/components/BodyCompositionModal.tsx',
    ]) {
      const content = read(file);
      assert.ok(!/border-slate-(100|200|300)/.test(content), `${file} still has generic border-slate-*`);
    }
    const lib = read('src/components/ExerciseLibraryModal.tsx');
    assert.ok(lib.includes('ss-divider-b pb-4 mb-4'));
  });
});
