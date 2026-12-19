import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('Today Page Redesign & Compact Layout', () => {
  it('orders all 5 main Today sections strictly from Greeting to Hydration & Nutrition Split Card', () => {
    const dashboard = read('src/components/Dashboard.tsx');

    const greetingIdx = dashboard.indexOf('data-testid="dashboard-welcome-section"');
    const todayInfoIdx = dashboard.indexOf('data-testid="today-information-card"');
    const workoutIdx = dashboard.indexOf('data-testid="today-workout-card"');
    const weeklyIdx = dashboard.indexOf('<WeeklyScheduleSection');
    const splitCardIdx = dashboard.indexOf('<TodayHydrationNutritionCard');

    assert.ok(greetingIdx > -1, 'Greeting Card must exist');
    assert.ok(todayInfoIdx > -1, 'Today Information Card must exist');
    assert.ok(workoutIdx > -1, 'Your Workout Card must exist');
    assert.ok(weeklyIdx > -1, 'WeeklyScheduleSection must exist');
    assert.ok(splitCardIdx > -1, 'TodayHydrationNutritionCard must exist');

    assert.ok(
      greetingIdx < todayInfoIdx &&
        todayInfoIdx < workoutIdx &&
        workoutIdx < weeklyIdx &&
        weeklyIdx < splitCardIdx,
      `Expected order Greeting < TodayInfo < Workout < Weekly < SplitCard, got ${[
        greetingIdx,
        todayInfoIdx,
        workoutIdx,
        weeklyIdx,
        splitCardIdx,
      ].join(' < ')}`
    );
  });

  it('keeps Greeting Card strictly limited to the user greeting with no date, label, or program info', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    const sectionStart = dashboard.indexOf('data-testid="dashboard-welcome-section"');
    const sectionEnd = dashboard.indexOf('</header>', sectionStart);
    assert.ok(sectionStart > -1 && sectionEnd > sectionStart);

    const greetingBlock = dashboard.slice(sectionStart, sectionEnd);
    assert.ok(greetingBlock.includes('dashboard.hello'), 'Greeting Card must display user greeting');
    assert.ok(greetingBlock.includes('font-extrabold italic uppercase font-display'), 'Greeting Card must keep Montserrat ExtraBold Italic');
    assert.ok(!greetingBlock.includes('formatDisplayDate'), 'Greeting Card must not include date');
    assert.ok(!greetingBlock.includes('Hari Ini'), 'Greeting Card must not include Hari Ini label');
    assert.ok(!greetingBlock.includes('activeProgram'), 'Greeting Card must not include program info');
  });

  it('renders separate compact Today Information Card with dynamic local date', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    const sectionStart = dashboard.indexOf('data-testid="today-information-card"');
    const sectionEnd = dashboard.indexOf('pending-goal-adjustment-banner', sectionStart);
    assert.ok(sectionStart > -1 && sectionEnd > sectionStart);

    const infoBlock = dashboard.slice(sectionStart, sectionEnd);
    assert.ok(infoBlock.includes('ss-card-secondary rounded-xl'), 'Today Info Card should use smaller secondary card styling');
    assert.ok(infoBlock.includes('formatDisplayDate(todayStr, language)'), 'Today Info Card must render dynamic local date');
  });

  it('removes duplicate standalone Hydration card and Progress Overview from Today', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    const resetMatches = dashboard.match(/data-testid="hydration-reset-btn"/g) || [];
    const add250Matches = dashboard.match(/data-testid="hydration-add-250-btn"/g) || [];
    const add500Matches = dashboard.match(/data-testid="hydration-add-500-btn"/g) || [];

    assert.equal(resetMatches.length, 0, 'Dashboard should delegate hydration reset button to TodayHydrationNutritionCard');
    assert.equal(add250Matches.length, 0, 'Dashboard should delegate +250 button to TodayHydrationNutritionCard');
    assert.equal(add500Matches.length, 0, 'Dashboard should delegate +500 button to TodayHydrationNutritionCard');
    assert.ok(!dashboard.includes('data-testid="progress-overview-section"'), 'Progress Overview must remain separated from Today');
    assert.ok(!dashboard.includes('data-testid="dashboard-winrate-overview-btn"'), 'Win Rate Overview button must remain separated from Today');
  });

  it('builds balanced two-column Hydration & Nutrition Split Card with empty state and macro summary', () => {
    const split = read('src/components/TodayHydrationNutritionCard.tsx');
    assert.ok(split.includes('data-testid="hydration-nutrition-split-card"'));
    assert.ok(split.includes('grid grid-cols-2 divide-x'), 'Split card must use two side-by-side columns with vertical divider');
    assert.ok(split.includes('data-testid="today-hydration-column"'));
    assert.ok(split.includes('data-testid="today-nutrition-column"'));
    assert.ok(split.includes('data-testid="hydration-reset-btn"'));
    assert.ok(split.includes('data-testid="hydration-add-250-btn"'));
    assert.ok(split.includes('data-testid="hydration-add-500-btn"'));
    assert.ok(split.includes('data-testid="today-nutrition-macros"'));
    assert.ok(split.includes('data-testid="today-nutrition-empty"'));
    assert.ok(split.includes('data-testid="today-open-nutrition-btn"'));
    assert.ok(split.includes('Belum ada makanan tercatat'));
    assert.ok(split.includes('No meals logged yet'));
    assert.ok(split.includes("c: 'K', f: 'L'"));
    assert.ok(split.includes("c: 'C', f: 'F'"));
  });

  it('keeps WeeklyScheduleSection compact with horizontal mobile scrolling and desktop 7-column layout', () => {
    const weekly = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(weekly.includes('lg:grid lg:grid-cols-7'), 'Desktop must keep 7-column grid');
    assert.ok(weekly.includes('overflow-x-auto'), 'Mobile must scroll horizontally inside the schedule card');
    assert.ok(weekly.includes('w-[88px] min-w-[88px]'), 'Mobile schedule tiles should stay compact');
    assert.ok(weekly.includes('font-extrabold uppercase tracking-tight font-display'));
  });

  it('removes the left sidebar navigation while keeping Win Rate and all tools accessible via Bottom Navigation', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(!dashboard.includes('<aside'), 'Left sidebar <aside> must be removed from Dashboard');
    assert.ok(!dashboard.includes('data-testid="sidebar-nav-progress-overview"'), 'Sidebar nav buttons must be removed');
    assert.ok(dashboard.includes('max-w-5xl mx-auto flex flex-col'), 'Content area must use wider centered layout without sidebar column');
    const qaStart = dashboard.indexOf('data-testid="quick-access-panel"');
    const qaEnd = dashboard.indexOf('activeSidebarMenu === \'progress_overview\'', qaStart);
    assert.ok(qaStart > -1 && qaEnd > qaStart);
    const qaBlock = dashboard.slice(qaStart, qaEnd);
    assert.ok(qaBlock.includes('Win Rate'), 'Win Rate must remain accessible inside Profile & Quick Access menu');
    assert.ok(qaBlock.includes('Progressive Overload'));
    assert.ok(qaBlock.includes('Cadangkan Data (JSON)'));
  });

  it('uses bundled theme-aware 3D fitness product visuals across Workout, Hydration, and Nutrition cards', () => {
    const assetSrc = read('src/components/TodayVisualAsset.tsx');
    assert.ok(assetSrc.includes('workout_dumbbell_light_1797655531471_transparent.png'));
    assert.ok(assetSrc.includes('workout_dumbbell_dark_1797655531361_transparent.png'));
    assert.ok(assetSrc.includes('hydration_droplet_light_1797655532582_transparent.png'));
    assert.ok(assetSrc.includes('hydration_droplet_dark_1797655532947_transparent.png'));
    assert.ok(assetSrc.includes('nutrition_shaker_light_1797655531735_transparent.png'));
    assert.ok(assetSrc.includes('nutrition_shaker_dark_1797655532714_transparent.png'));
    assert.ok(!assetSrc.includes('http://') && !assetSrc.includes('https://'), 'Must not rely on external image URLs');

    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(dashboard.includes('variant="dumbbell"'), 'Your Workout Card must display the 3D dumbbell visual');
    const split = read('src/components/TodayHydrationNutritionCard.tsx');
    assert.ok(split.includes('variant="hydration"'), 'Hydration column must display the 3D water droplet visual');
    assert.ok(split.includes('variant="nutrition"'), 'Nutrition column must display the 3D shaker visual');
  });
});
